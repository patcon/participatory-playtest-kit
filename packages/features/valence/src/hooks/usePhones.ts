import type { ChannelsOf } from "@workspace/room";
import type { StreamStore } from "@workspace/room/client";
import { useStream } from "@workspace/room/react";
import type { Cluster, ValenceTypes } from "../feature.ts";
import { phoneRows } from "../front/phoneSummary.ts";
import type { PhoneRow } from "../front/phoneSummary.ts";

/** What the emcee and the front read live: each phone's valence and activity, and its group. */
export type Streams = StreamStore<ChannelsOf<ValenceTypes>>;

/**
 * Every phone that has sent anything, by its participant's pid, in the order this screen first heard
 * from it (a phone says its activity first): its valence now and what its holder is doing. Read on
 * its own, so a batch re-renders only what reads it.
 */
export function usePhones(streams: Streams): Array<PhoneRow> {
  return phoneRows(useStream(streams, "valence"), useStream(streams, "activity"));
}

/** Each phone's live group and neighbours, by pid: the room regroups them every 2 s. */
export function useClusters(streams: Streams): ReadonlyMap<string, Cluster> {
  return useStream(streams, "cluster");
}
