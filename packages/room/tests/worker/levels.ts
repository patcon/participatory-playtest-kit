import { z } from "zod";
import type { Feature, TimedSample } from "../../src/feature.ts";

/**
 * A feature with nothing but a stream and two channels derived from it, to test the room's
 * derived channels: each participant's `level`, its `mean` over the window, and how many levels
 * it sent within the window (`recent`), which it has none of when it sent none.
 */
export interface LevelsTypes {
  state: null;
  actions: { participant: never; emcee: never };
  views: { participant: null; emcee: null; front: null };
  streams: { level: number };
  derived: { mean: number; recent: number };
}

export const WINDOW_MS = 600;
export const EVERY_MS = 200;

function mean(samples: ReadonlyArray<TimedSample<number>>): number {
  return samples.reduce((sum, { value }) => sum + value, 0) / samples.length;
}

export const levels: Feature<LevelsTypes> = {
  name: "levels",
  initial: null,
  actions: { participant: z.never(), emcee: z.never() },
  reduce: (state) => ({ state }),
  views: { participant: () => null, emcee: () => null, front: () => null },
  streams: { level: z.number() },
  derive: {
    mean: {
      from: ["level"],
      windowMs: WINDOW_MS,
      everyMs: EVERY_MS,
      run: (history) =>
        new Map([...(history.level ?? [])].map(([pid, samples]) => [pid, mean(samples)])),
    },
    recent: {
      from: ["level"],
      windowMs: WINDOW_MS,
      everyMs: EVERY_MS,
      run: (history, now) =>
        new Map(
          [...(history.level ?? [])].flatMap(([pid, samples]) => {
            const count = samples.filter(({ at }) => at >= now - WINDOW_MS).length;
            return count > 0 ? [[pid, count] as const] : [];
          }),
        ),
    },
  },
};
