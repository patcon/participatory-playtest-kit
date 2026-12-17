import { AgentClient } from "agents/client";
import type { ActingRole, FeatureTypes, Role } from "./feature.ts";
import { ACT, answerPing, parseServerMessage } from "./protocol.ts";
import type { ConnectQuery } from "./protocol.ts";

/** Ready once the room's first view arrives, and back to connecting while the socket is down. */
export type RoomStatus = "connecting" | "open";

export interface RoomSnapshot<V> {
  status: RoomStatus;
  /** The last view the room sent this screen; undefined until the first. */
  view: V | undefined;
}

/** Where a socket reaches a feature's room. */
export interface RoomAddress {
  /** The feature's name, its room's path segment. */
  feature: { name: string };
  /** The session, one room per session. */
  session: string;
  /** This socket's connection id; random by default. */
  id?: string;
  /** Defaults to `location.host`. */
  host?: string;
  /** Defaults to `wss` on https pages, else `ws`: the agents client would pick `ws` on a LAN. */
  protocol?: "ws" | "wss";
}

export interface RoomTarget<R extends Role> extends RoomAddress {
  role: R;
  /** Who this screen is, across reconnects and devices; the connection id when left out. */
  pid?: string;
}

/** A socket to `address`'s room, connecting with `query`. The one place a room socket is opened. */
export function roomSocket(address: RoomAddress, query: ConnectQuery): AgentClient {
  return new AgentClient({
    agent: address.feature.name,
    name: address.session,
    id: address.id,
    host: address.host ?? location.host,
    protocol: address.protocol ?? (location.protocol === "https:" ? "wss" : "ws"),
    query,
  });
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
  const socket = roomSocket(
    target,
    target.pid === undefined ? { role: target.role } : { role: target.role, pid: target.pid },
  );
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
