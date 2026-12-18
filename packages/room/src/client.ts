import { AgentClient } from "agents/client";
import type {
  ActingRole,
  ChannelsOf,
  FeatureTypes,
  ParticipantId,
  Role,
  StreamsOf,
} from "./feature.ts";
import { ACT, answerPing, parseServerMessage, sampleFrame } from "./protocol.ts";
import type { ConnectQuery, StreamMessage } from "./protocol.ts";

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

/**
 * Each channel's latest value for each participant, as the room last told this screen: the
 * samples on its streams and the values of its derived channels.
 */
export type StreamSnapshot<S> = ReadonlyMap<
  keyof S & string,
  ReadonlyMap<ParticipantId, S[keyof S & string]>
>;

/** A screen's streams, as a store React can read, apart from its view so a sample doesn't re-render a view. */
export interface StreamStore<S> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => StreamSnapshot<S>;
}

/** One screen's connection to its room, as a store React can read. */
export interface RoomConnection<T extends FeatureTypes, R extends Role> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => RoomSnapshot<T["views"][R]>;
  /** Rejects with the room's reason when it refuses the action. */
  act: (action: R extends ActingRole ? T["actions"][R] : never) => Promise<void>;
  /**
   * This participant's latest value on `channel`. Fire and forget: the room keeps only the latest,
   * so send on change. Sent again whenever the socket reopens.
   */
  sample: <C extends keyof StreamsOf<T> & string>(
    channel: R extends "participant" ? C : never,
    value: StreamsOf<T>[C],
  ) => void;
  /** Everyone's samples and derived values, for the emcee and the front; participants get none. */
  streams: StreamStore<ChannelsOf<T>>;
  close: () => void;
}

/**
 * The streams after `message`. `fresh` is the first after the socket (re)opened, the room's whole
 * set, so it replaces what was there rather than adding to it.
 */
function applyStream(
  streams: ReadonlyMap<string, ReadonlyMap<ParticipantId, unknown>>,
  { samples, left, cleared = {} }: StreamMessage,
  fresh: boolean,
): ReadonlyMap<string, ReadonlyMap<ParticipantId, unknown>> {
  const next = new Map(fresh ? [] : streams);
  for (const [channel, byPid] of next) {
    const gone = [...left, ...(cleared[channel] ?? [])];
    if (gone.some((pid) => byPid.has(pid))) {
      next.set(channel, new Map([...byPid].filter(([pid]) => !gone.includes(pid))));
    }
  }
  for (const [channel, byPid] of Object.entries(samples)) {
    next.set(channel, new Map([...(next.get(channel) ?? []), ...Object.entries(byPid)]));
  }
  return next;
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
  const streamListeners = new Set<() => void>();
  let streams: ReadonlyMap<string, ReadonlyMap<ParticipantId, unknown>> = new Map();
  let fresh = true;
  /** This screen's own latest samples, by channel, to send again when the socket reopens. */
  const latest = new Map<string, string>();
  socket.addEventListener("open", () => {
    fresh = true;
    for (const frame of latest.values()) {
      socket.send(frame);
    }
  });
  socket.addEventListener("message", (event: MessageEvent) => {
    answerPing(event.data, (message) => socket.send(message));
    const message = parseServerMessage(event.data);
    if (message?.type === "room.view") {
      set({ status: "open", view: message.view });
    } else if (message?.type === "room.stream") {
      streams = applyStream(streams, message, fresh);
      fresh = false;
      for (const listener of streamListeners) {
        listener();
      }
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
    sample: (channel, value) => {
      const frame = sampleFrame(channel, value);
      latest.set(channel, frame);
      // A closed socket would queue every one; the latest goes out when it reopens.
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(frame);
      }
    },
    streams: {
      subscribe: (listener) => {
        streamListeners.add(listener);
        return () => streamListeners.delete(listener);
      },
      // The room parsed each sample against its channel's schema, from the feature this screen has.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      getSnapshot: () => streams as StreamSnapshot<ChannelsOf<T>>,
    },
    close: () => socket.close(),
  };
}
