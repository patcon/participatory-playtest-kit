import { AgentClient } from "agents/client";
import type { ActingRole, FeatureTypes, Role } from "./feature.ts";
import { ACT, answerPing, parseServerMessage } from "./protocol.ts";

/** Ready once the room's first view arrives, and back to connecting while the socket is down. */
export type RoomStatus = "connecting" | "open";

export interface RoomSnapshot<V> {
  status: RoomStatus;
  /** The last view the room sent this screen; undefined until the first. */
  view: V | undefined;
}

export interface RoomTarget<R extends Role> {
  /** The feature's name, its room's path segment. */
  feature: { name: string };
  /** The session, one room per session. */
  session: string;
  role: R;
  /** Who this screen is, across reconnects and devices; the connection id when left out. */
  pid?: string;
  /** This socket's connection id; random by default. */
  id?: string;
  /** Defaults to `location.host`. */
  host?: string;
  /** Defaults to `wss` on https pages, else `ws`: the agents client would pick `ws` on a LAN. */
  protocol?: "ws" | "wss";
}

/** One screen's connection to its room, as a store React can read. */
export interface RoomConnection<T extends FeatureTypes, R extends Role> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => RoomSnapshot<T["views"][R]>;
  /** Rejects with the room's reason when it refuses the action. */
  act: (action: R extends ActingRole ? T["actions"][R] : never) => Promise<void>;
  close: () => void;
}

/** Connects one screen to its feature's room: views in, actions out, pings answered. */
export function connectRoom<T extends FeatureTypes, R extends Role>(
  target: RoomTarget<R>,
): RoomConnection<T, R> {
  const socket = new AgentClient({
    agent: target.feature.name,
    name: target.session,
    id: target.id,
    host: target.host ?? location.host,
    protocol: target.protocol ?? (location.protocol === "https:" ? "wss" : "ws"),
    query:
      target.pid === undefined ? { role: target.role } : { role: target.role, pid: target.pid },
  });
  const listeners = new Set<() => void>();
  let snapshot: RoomSnapshot<T["views"][R]> = { status: "connecting", view: undefined };
  const set = (next: RoomSnapshot<T["views"][R]>) => {
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  };
  socket.addEventListener("message", (event: MessageEvent) => {
    answerPing(event.data, (message) => socket.send(message));
    const message = parseServerMessage(event.data);
    if (message?.type === "room.view") {
      set({ status: "open", view: message.view });
    }
  });
  socket.addEventListener("close", () => {
    if (snapshot.status === "open") {
      set({ ...snapshot, status: "connecting" });
    }
  });
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    act: async (action) => {
      await socket.call(ACT, [action]);
    },
    close: () => socket.close(),
  };
}
