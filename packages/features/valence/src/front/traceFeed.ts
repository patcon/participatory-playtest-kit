import { MAX_TRAIL_SECONDS } from "@workspace/valence-traces/settings";
import { createTraces, writeTraces } from "@workspace/valence-traces/traces";
import type { Traces } from "@workspace/valence-traces/traces";
import type { ChannelsOf } from "@workspace/room";
import type { StreamSnapshot } from "@workspace/room/client";
import type { ValenceTypes } from "../feature.ts";
import { receive, replayAt } from "./replay.ts";
import type { Sample } from "./replay.ts";

/** Samples a second written to the front's ring: the visualiser wants at least 16. */
export const RING_RATE = 20;

/**
 * The front's ring of every phone's recent valence, and the valences it received to write it from,
 * by phone, each a beat behind, as the bars replay theirs. NaN is no reading.
 */
export interface TraceFeed {
  traces: Traces;
  samples: Map<string, Array<Sample>>;
  /** How far behind the stream the ring is written (ms). */
  delay: number;
}

/** A feed holding the longest trail the settings allow, at `RING_RATE`. */
export function createFeed(delay: number): TraceFeed {
  return {
    traces: createTraces({ rate: RING_RATE, seconds: MAX_TRAIL_SECONDS }),
    samples: new Map(),
    delay,
  };
}

/**
 * Each phone's valence now in a screen's streams, NaN for none: a null, or a phone on its start
 * screen, whatever it last sent.
 */
export function readingsOf(streams: StreamSnapshot<ChannelsOf<ValenceTypes>>): Map<string, number> {
  const valences = streams.get("valence") ?? new Map<string, unknown>();
  const activities = streams.get("activity") ?? new Map<string, unknown>();
  const ids = new Set([...activities.keys(), ...valences.keys()]);
  return new Map(
    [...ids].map((id) => {
      const v = valences.get(id);
      const reading = activities.get(id) !== "arrived" && typeof v === "number" ? v : Number.NaN;
      return [id, reading];
    }),
  );
}

const same = (a: number, b: number) => a === b || (Number.isNaN(a) && Number.isNaN(b));

/** Takes each phone's valence now, received at `at`; a phone missing from `readings` has none from then. */
export function feed(f: TraceFeed, readings: ReadonlyMap<string, number>, at: number): void {
  for (const [id, v] of readings) {
    const samples = f.samples.get(id) ?? [];
    const last = samples.at(-1);
    if (last === undefined || !same(last.v, v)) {
      f.samples.set(id, receive(samples, at, v, f.delay));
    }
  }
  for (const [id, samples] of f.samples) {
    if (!readings.has(id) && !Number.isNaN(samples.at(-1)?.v ?? Number.NaN)) {
      f.samples.set(id, receive(samples, at, Number.NaN, f.delay));
    }
  }
}

/**
 * Writes the ring's next sample: each phone where its valences put it at `at`, a beat behind.
 * Forgets what it's past, and a phone once it has nothing but a gap.
 */
export function writeFeed(f: TraceFeed, at: number): void {
  const t = at - f.delay;
  const readings = new Map<string, number>();
  for (const [id, samples] of f.samples) {
    while (samples.length > 1 && samples[1].at <= t) {
      samples.shift();
    }
    const v = replayAt(samples, t);
    if (samples.length === 1 && Number.isNaN(v)) {
      f.samples.delete(id);
    }
    readings.set(id, v);
  }
  writeTraces(f.traces, readings);
}
