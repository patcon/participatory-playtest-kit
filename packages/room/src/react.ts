import { useState, useSyncExternalStore } from "react";
import { connectRoom } from "./client.ts";
import type { RoomConnection, RoomSnapshot, StreamStore } from "./client.ts";
import type { ChannelsOf, Feature, FeatureTypes, ParticipantId, Role } from "./feature.ts";

type Act<T extends FeatureTypes, R extends Role> = RoomConnection<T, R>["act"];
type Sample<T extends FeatureTypes, R extends Role> = RoomConnection<T, R>["sample"];

const CONNECTING: RoomSnapshot<never> = { status: "connecting", view: undefined };
const NO_STREAMS: ReadonlyMap<never, never> = new Map<never, never>();
const NO_SAMPLES: ReadonlyMap<never, never> = new Map<never, never>();

/**
 * A room connection that opens when React subscribes and closes when it unsubscribes. Each
 * channel's latest sample goes out whenever it opens, so one sent before, as from a child's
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
  const latest = new Map<string, (to: RoomConnection<T, R>) => void>();
  const notifyStreams = () => {
    for (const listener of streamListeners) {
      listener();
    }
  };
  return {
    subscribe: (listener: () => void) => {
      const open = connectRoom<T, R>({ feature, session, role, pid });
      room = open;
      for (const send of latest.values()) {
        send(open);
      }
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
      const send = (to: RoomConnection<T, R>) => to.sample(channel, value);
      latest.set(channel, send);
      if (room) {
        send(room);
      }
    }) satisfies Sample<T, R>,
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
 * when the session, role or pid changes. A participant sends stream samples with `sample`; the
 * emcee and the front read everyone's, and the derived channels' values, with
 * `useStream(streams, channel)`, which re-renders only what reads them.
 */
export function useRoom<T extends FeatureTypes, R extends Role>(
  feature: Feature<T>,
  session: string,
  role: R,
  pid?: string,
): RoomSnapshot<T["views"][R]> & {
  act: Act<T, R>;
  sample: Sample<T, R>;
  streams: StreamStore<ChannelsOf<T>>;
} {
  const room = lazyRoom(feature, session, role, pid);
  const snapshot = useSyncExternalStore(room.subscribe, room.getSnapshot);
  return { ...snapshot, act: room.act, sample: room.sample, streams: room.streams };
}

/**
 * Each participant's latest value on `channel`, a stream or a derived channel, by pid,
 * re-rendering as batches arrive.
 */
export function useStream<S, C extends keyof S & string>(
  streams: StreamStore<S>,
  channel: C,
): ReadonlyMap<ParticipantId, S[C]> {
  // A channel's map holds only that channel's samples; the snapshot's type can't say which is which.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return useSyncExternalStore(
    streams.subscribe,
    () => streams.getSnapshot().get(channel) ?? NO_SAMPLES,
  ) as ReadonlyMap<ParticipantId, S[C]>;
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
