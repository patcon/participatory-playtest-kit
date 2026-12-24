import { z } from "zod";
import type { Feature } from "../../src/feature.ts";

/**
 * A feature that saves everyone's latest `level` in `inMs`, to test what `reduce` reads of the
 * streams and the room's `timer`: asking again moves the time, and `null` calls it off.
 */
export interface SnapsTypes {
  state: { at: number | null; saved: Array<Record<string, number>> };
  actions: { participant: never; emcee: { inMs: number | null } };
  views: { participant: null; emcee: { saved: Array<Record<string, number>> }; front: null };
  streams: { level: number };
}

export const snaps: Feature<SnapsTypes> = {
  name: "snaps",
  initial: { at: null, saved: [] },
  actions: { participant: z.never(), emcee: z.object({ inMs: z.number().nullable() }) },
  reduce(state, event, { now, latest }) {
    if (event.type === "timer") {
      return {
        state: { at: null, saved: [...state.saved, Object.fromEntries(latest.level ?? [])] },
      };
    }
    if (event.type === "acted" && event.role === "emcee") {
      const { inMs } = event.action;
      return { state: { ...state, at: inMs === null ? null : now + inMs } };
    }
    return { state };
  },
  timerAt: ({ at }) => at ?? undefined,
  views: { participant: () => null, emcee: ({ saved }) => ({ saved }), front: () => null },
  streams: { level: z.number() },
};
