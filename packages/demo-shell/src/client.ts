import { AgentClient } from "agents/client";
import { createActor } from "xstate";
import { demoShellMachine } from "./machine.ts";
import type { FormFactor, RoleManifest, Theme } from "./machine.ts";
import { z } from "zod";
import { ClientMessage, DEMO_ROOM_AGENT, ServerMessage, decode, encode } from "./protocol.ts";
import { demoPath } from "./routes.ts";

/** Socket lifecycle, for evidence logs. */
export type DemoSocketEvent =
  | { type: "open"; connectionId: string }
  | { type: "close"; code: number; reason: string; wasClean: boolean };

export interface DemoSessionOptions {
  /** The demo session, `/:uuid/demo`. */
  uuid: string;
  /** Where the demo app is mounted, such as "/counter"; the invite link goes there. Defaults to "". */
  base?: string;
  formFactor: FormFactor;
  manifest: RoleManifest;
  /** Form factor of the device whose QR / share link opened this page. */
  invitedBy?: FormFactor;
  /** Connection id of that device (`inv` in the link). */
  inviteId?: string;
  /** The theme to show until the room's arrives. */
  theme?: Theme;
  /** This page's connection id; random by default. Kept across reconnects. */
  connectionId?: string;
  /** Defaults to `location.host`. */
  host?: string;
  /**
   * Defaults to `wss` on https pages, else `ws`. Always set: the agents client
   * picks `ws` for localhost and private addresses on its own.
   */
  protocol?: "ws" | "wss";
  onSocketEvent?: (event: DemoSocketEvent) => void;
}

/**
 * Run the demo shell machine for this device and keep it in step with the
 * session room: room messages become machine events, and the machine's swaps go
 * back to the room.
 */
export function connectDemoSession(options: DemoSessionOptions) {
  const { uuid, formFactor, manifest, invitedBy, inviteId, theme, onSocketEvent } = options;
  const base = options.base ?? "";
  const host = options.host ?? page().host;
  const protocol = options.protocol ?? (page().protocol === "https:" ? "wss" : "ws");

  const actor = createActor(demoShellMachine, {
    input: { formFactor, manifest, invitedBy, theme },
  });
  const socket = new AgentClient({
    agent: DEMO_ROOM_AGENT,
    name: uuid,
    id: options.connectionId,
    host,
    protocol,
    query: inviteId === undefined ? { ff: formFactor } : { ff: formFactor, inv: inviteId },
  });

  socket.addEventListener("open", () => {
    onSocketEvent?.({ type: "open", connectionId: socket.id });
  });
  socket.addEventListener("close", (event) => {
    onSocketEvent?.({
      type: "close",
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean,
    });
    if (actor.getSnapshot().status === "active") {
      actor.send({ type: "self.disconnected" });
    }
  });
  socket.addEventListener("message", (event: MessageEvent) => {
    const message = decode(ServerMessage, event.data);
    switch (message?.type) {
      case "demo.roster":
        actor.send({ type: "session.assigned", assignment: message.assignment });
        actor.send({ type: "session.themed", theme: message.theme });
        for (const peer of message.peers) {
          actor.send({ type: "peer.joined", formFactor: peer.formFactor, connectionId: peer.id });
        }
        break;
      case "demo.assigned":
        actor.send({ type: "session.assigned", assignment: message.assignment });
        break;
      case "demo.themed":
        actor.send({ type: "session.themed", theme: message.theme });
        break;
      case "demo.joined":
        actor.send({
          type: "peer.joined",
          formFactor: message.peer.formFactor,
          connectionId: message.peer.id,
        });
        break;
      case "demo.left":
        actor.send({
          type: "peer.left",
          formFactor: message.peer.formFactor,
          connectionId: message.peer.id,
        });
        break;
      case undefined:
        break;
    }
  });
  actor.on("session.swapRequested", ({ assignment }) => {
    // Buffered while the socket is down; the room echoes the stored value to every device.
    socket.send(encode(ClientMessage, { type: "demo.assign", assignment }));
  });
  actor.on("session.themeRequested", ({ theme }) => {
    socket.send(encode(ClientMessage, { type: "demo.theme", theme }));
  });
  actor.start();

  return {
    actor,
    socket,
    /** The link a QR code or Web Share hands to the other device. */
    inviteUrl(): string {
      const origin = `${protocol === "wss" ? "https" : "http"}://${host}`;
      const query = new URLSearchParams({ inv: socket.id, by: formFactor });
      return `${origin}${demoPath(base, uuid)}?${query.toString()}`;
    },
    dispose(): void {
      socket.close();
      actor.stop();
    },
  };
}

export type DemoSession = ReturnType<typeof connectDemoSession>;

const Page = z.object({ location: z.object({ host: z.string(), protocol: z.string() }) });

/** The browser page's location; only read when `host` or `protocol` isn't given. */
function page(): { host: string; protocol: string } {
  return Page.parse(globalThis).location;
}
