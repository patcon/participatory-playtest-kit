import type { SimPolicy } from "@workspace/simulator";
import type { Code, ParticipantAction } from "../feature.ts";
import type { RoomPlan } from "./chairs.ts";
import type { PickPlan } from "./picking.ts";

export interface SimPlan extends RoomPlan, PickPlan {
  /** Sims join over the first half, and enter codes before the end. */
  durationMs: number;
}

export const DEFAULT_PLAN: SimPlan = {
  layout: "grid",
  rows: 6,
  cols: 8,
  empty: 0,
  seed: 1,
  neighbours: 2,
  strategy: "front-right",
  durationMs: 20_000,
};

/** Ease-in-out cubic on [0, 1]. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * A sim in its seat: it joins at a time in the first half of the run, then enters the codes of those
 * `picksFor` gives it at eased times before the end. It looks each code up with `codeOf` when it acts,
 * and tries again on a later tick if that neighbour has none yet.
 */
export function enterNeighbours(
  { durationMs }: Pick<SimPlan, "durationMs">,
  picksFor: (id: string) => ReadonlyArray<string>,
  codeOf: (pid: string) => Code | undefined,
): SimPolicy<ParticipantAction> {
  return (random, id) => {
    const joinAtMs = Math.round((random() * durationMs) / 2);
    let pending = picksFor(id).map((pid) => ({
      pid,
      atMs: joinAtMs + Math.round(easeInOut(random()) * (durationMs - joinAtMs)),
    }));
    return {
      joinAtMs,
      act: (tMs) => {
        const entered: Array<ParticipantAction> = [];
        pending = pending.filter(({ pid, atMs }) => {
          const code = atMs <= tMs ? codeOf(pid) : undefined;
          if (code !== undefined) {
            entered.push({ type: "enter", code });
          }
          return code === undefined;
        });
        return entered;
      },
    };
  };
}
