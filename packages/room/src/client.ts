import { AgentClient } from "agents/client";
import type { ActionOf, ChannelsOf, FeatureTypes, ParticipantId, Role, SentBy } from "./feature.ts";
import { ACT, answerPing, parseServerMessage, sampleFrame } from "./protocol.ts";
import type { ConnectQuery, SampleMessage, StreamMessage } from "./protocol.ts";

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
  /** This screen's samples from before it connected, by channel, to send once it has. */
  samples?: SampleMessage["samples"];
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
 * samples on its streams and the values of its derived channels. On a host stream, for each of the
 * emcee's and the front's screens, by connection id.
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

const NO_SAMPLES: ReadonlyMap<never, never> = new Map<never, never>();

/**
 * Each participant's latest value on `channel`, a stream or a derived channel, by pid, as of now:
 * for a screen that draws every frame, where `useStream` would re-render it on every batch.
 */
export function readStream<S, C extends keyof S & string>(
  streams: StreamStore<S>,
  channel: C,
): ReadonlyMap<ParticipantId, S[C]> {
  // A channel's map holds only that channel's samples; the snapshot's type can't say which is which.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return (streams.getSnapshot().get(channel) ?? NO_SAMPLES) as ReadonlyMap<ParticipantId, S[C]>;
}

/** One screen's connection to its room, as a store React can read. */
export interface RoomConnection<T extends FeatureTypes, R extends Role> {
  /** This screen's connection id, the same when its socket reopens: what its samples on a host stream are under. */
  id: string;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => RoomSnapshot<T["views"][R]>;
  /** Rejects with the room's reason when it refuses the action. */
  act: (action: R extends Role ? ActionOf<T, R> : never) => Promise<void>;
  /**
   * This screen's latest value on `channel`: one of the feature's `streams` for a participant, of its
   * `hostStreams` for the emcee and the front. Fire and forget: the room keeps only the latest, so
   * send on change. Sent again whenever the socket reopens.
   */
  sample: <C extends keyof SentBy<T, R> & string>(channel: C, value: SentBy<T, R>[C]) => void;
  /** `sample` on several channels at once, in one message, for values that change together. */
  samples: (values: R extends Role ? Partial<SentBy<T, R>> : never) => void;
  /**
   * Everyone's samples and derived values, for the emcee and the front; participants get only the
   * channels their feature shares with them.
   */
  streams: StreamStore<ChannelsOf<T>>;
  close: () => void;
}

/**
 * The streams after `message`. One marked `whole`, such as the first after the socket (re)opened, is
 * the room's whole set, so it replaces what was there rather than adding to it.
 */
function applyStream(
  streams: ReadonlyMap<string, ReadonlyMap<ParticipantId, unknown>>,
  { samples, left, cleared = {}, whole = false }: StreamMessage,
): ReadonlyMap<string, ReadonlyMap<ParticipantId, unknown>> {
  const next = new Map(whole ? [] : streams);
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
  /** This screen's own latest samples, by channel, to send again when the socket reopens. */
  const latest = new Map(Object.entries(target.samples ?? {}));
  const send = (values: SampleMessage["samples"]) => {
    for (const [channel, value] of Object.entries(values)) {
      latest.set(channel, value);
    }
    // A closed socket would queue every one; the latest goes out when it reopens.
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(sampleFrame(values));
    }
  };
  socket.addEventListener("open", () => {
    if (latest.size > 0) {
      socket.send(sampleFrame(Object.fromEntries(latest)));
    }
  });
  socket.addEventListener("message", (event: MessageEvent) => {
    answerPing(event.data, (message) => socket.send(message));
    const message = parseServerMessage(event.data);
    if (message?.type === "room.view") {
      set({ status: "open", view: message.view });
    } else if (message?.type === "room.stream") {
      streams = applyStream(streams, message);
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
    id: socket.id,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    act: async (action) => {
      await socket.call(ACT, [action]);
    },
    sample: (channel, value) => send({ [channel]: value }),
    samples: (values) => send(values),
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
