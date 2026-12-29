import { useState, useSyncExternalStore } from "react";
import { connectRoom, readStream } from "./client.ts";
import type { RoomConnection, RoomSnapshot, StreamStore } from "./client.ts";
import type { ChannelsOf, Feature, FeatureTypes, ParticipantId, Role } from "./feature.ts";

type Act<T extends FeatureTypes, R extends Role> = RoomConnection<T, R>["act"];
type Sample<T extends FeatureTypes, R extends Role> = RoomConnection<T, R>["sample"];
type Samples<T extends FeatureTypes, R extends Role> = RoomConnection<T, R>["samples"];

const CONNECTING: RoomSnapshot<never> = { status: "connecting", view: undefined };
const NO_STREAMS: ReadonlyMap<never, never> = new Map<never, never>();

/** A connection id. Not `crypto.randomUUID`, which a page served over plain http, as on a LAN, doesn't have. */
function connectionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * A room connection that opens when React subscribes and closes when it unsubscribes. The
 * latest samples go out whenever it opens, so one sent before, as from a child's
 * mount effect (which runs before its parent subscribes), isn't lost.
 */
function lazyRoom<T extends FeatureTypes, R extends Role>(
  feature: Feature<T>,
  session: string,
  role: R,
  pid: string | undefined,
) {
  let room: RoomConnection<T, R> | undefined;
  // Kept here, not on the connection: a child reading streams subscribes before the view opens it.
  const streamListeners = new Set<() => void>();
  const latest = new Map<string, unknown>();
  const id = connectionId();
  const notifyStreams = () => {
    for (const listener of streamListeners) {
      listener();
    }
  };
  return {
    id,
    subscribe: (listener: () => void) => {
      const samples = Object.fromEntries(latest);
      const open = connectRoom<T, R>({ feature, session, id, role, pid, samples });
      room = open;
      const unsubscribe = open.subscribe(listener);
      const unsubscribeStreams = open.streams.subscribe(notifyStreams);
      return () => {
        unsubscribe();
        unsubscribeStreams();
        open.close();
        room = undefined;
      };
    },
    getSnapshot: (): RoomSnapshot<T["views"][R]> => room?.getSnapshot() ?? CONNECTING,
    act: ((action) =>
      room ? room.act(action) : Promise.reject(new Error("Not connected."))) satisfies Act<T, R>,
    sample: ((channel, value) => {
      latest.set(channel, value);
      room?.sample(channel, value);
    }) satisfies Sample<T, R>,
    samples: ((values) => {
      for (const [channel, value] of Object.entries(values)) {
        latest.set(channel, value);
      }
      room?.samples(values);
    }) satisfies Samples<T, R>,
    streams: {
      subscribe: (listener: () => void) => {
        streamListeners.add(listener);
        return () => streamListeners.delete(listener);
      },
      getSnapshot: () => room?.streams.getSnapshot() ?? NO_STREAMS,
    } satisfies StreamStore<ChannelsOf<T>>,
  };
}

/**
 * This screen's view of the session's room, and its way to act. Connects while mounted, again
 * when the session, role or pid changes. A participant sends stream samples with `sample`, or
 * `samples` for several channels at once, and the emcee and the front the same on the host streams.
 * Those two read everyone's, and the derived channels' values, with `useStream(streams, channel)`,
 * which re-renders only what reads them. A participant reads the channels its feature shares the same
 * way. `id` is this screen's connection id, to tell its own samples on a host stream from others'.
 */
export function useRoom<T extends FeatureTypes, R extends Role>(
  feature: Feature<T>,
  session: string,
  role: R,
  pid?: string,
): RoomSnapshot<T["views"][R]> & {
  id: string;
  act: Act<T, R>;
  sample: Sample<T, R>;
  samples: Samples<T, R>;
  streams: StreamStore<ChannelsOf<T>>;
} {
  const room = lazyRoom(feature, session, role, pid);
  const snapshot = useSyncExternalStore(room.subscribe, room.getSnapshot);
  return {
    ...snapshot,
    id: room.id,
    act: room.act,
    sample: room.sample,
    samples: room.samples,
    streams: room.streams,
  };
}

/**
 * Each participant's latest value on `channel`, a stream or a derived channel, by pid,
 * re-rendering as batches arrive.
 */
export function useStream<S, C extends keyof S & string>(
  streams: StreamStore<S>,
  channel: C,
): ReadonlyMap<ParticipantId, S[C]> {
  return useSyncExternalStore(streams.subscribe, () => readStream(streams, channel));
}

/**
 * Who this tab's participant is on `page`: `given` when there is one, such as a demo's person.
 * Otherwise an id kept per tab and per page, so a reload is the same participant, another tab
 * someone else, and the emcee's preview apart from any /participate.
 */
export function useParticipantId(
  page: "participate" | "emcee",
  given?: ParticipantId,
): ParticipantId {
  const [pid] = useState(() => given ?? tabPid(page));
  return pid;
}

function tabPid(page: "participate" | "emcee"): ParticipantId {
  const key = `room.pid.${page}`;
  const own = sessionStorage.getItem(key) ?? crypto.randomUUID().slice(0, 8);
  sessionStorage.setItem(key, own);
  return own;
}
