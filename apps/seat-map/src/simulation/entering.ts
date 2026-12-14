import type { SimPolicy } from "@workspace/simulator";
import type { Code, ParticipantAction } from "../../shared/seatMap.ts";
import type { Grid, Seating, Strategy } from "./seating.ts";

export interface SimPlan extends Grid {
  /** How many neighbours each sim enters: 2.7 is always 2, and a third 70% of the time. */
  neighbours: number;
  strategy: Strategy;
  /** Sims join over the first half, and enter codes before the end. */
  durationMs: number;
}

export const DEFAULT_PLAN: SimPlan = {
  rows: 5,
  cols: 6,
  neighbours: 2,
  strategy: "front-right",
  durationMs: 20_000,
};

/** Ease-in-out cubic on [0, 1]. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * A sim in its seat: it joins at a time in the first half of the run, then enters the codes of
 * the neighbours it picks at eased times before the end. It looks each code up with `codeOf`
 * when it acts, and tries again on a later tick if that neighbour has none yet.
 */
export function enterNeighbours(
  plan: SimPlan,
  seats: Seating,
  codeOf: (pid: string) => Code | undefined,
): SimPolicy<ParticipantAction> {
  return (random, id) => {
    const joinAtMs = Math.round((random() * plan.durationMs) / 2);
    const seat = seats.seatOf(id);
    if (seat === undefined) {
      return { joinAtMs, act: () => [] };
    }
    const whole = Math.floor(plan.neighbours);
    const count = whole + (random() < plan.neighbours - whole ? 1 : 0);
    let pending = seats
      .neighbours(seat, plan.strategy, random)
      .slice(0, count)
      .flatMap((next) => seats.pidAt(next) ?? [])
      .map((pid) => ({
        pid,
        atMs: joinAtMs + Math.round(easeInOut(random()) * (plan.durationMs - joinAtMs)),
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
