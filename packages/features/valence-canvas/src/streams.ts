import type { ChannelsOf, ParticipantId } from "@workspace/room";
import { readStream } from "@workspace/room/client";
import type { StreamStore } from "@workspace/room/client";
import type { ValenceTypes } from "@workspace/valence/feature";
import type { Streams as ValenceStreams } from "@workspace/valence/parts";
import type { ValenceCanvasTypes } from "./feature.ts";

/** What a screen reads live: valence's channels, and where everyone's finger is. */
export type Streams = StreamStore<ChannelsOf<ValenceCanvasTypes>>;

type ValenceChannels = ChannelsOf<ValenceTypes>;

/** Valence's own channels of `streams`, for its parts to read. */
export function valenceStreams(streams: Streams): ValenceStreams {
  return {
    subscribe: streams.subscribe,
    getSnapshot: () =>
      new Map<
        keyof ValenceChannels,
        ReadonlyMap<ParticipantId, ValenceChannels[keyof ValenceChannels]>
      >([
        ["valence", readStream(streams, "valence")],
        ["activity", readStream(streams, "activity")],
        ["cluster", readStream(streams, "cluster")],
      ]),
  };
}
