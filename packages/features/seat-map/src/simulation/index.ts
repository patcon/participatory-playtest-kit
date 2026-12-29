import { roomCrowd } from "@workspace/room/sims";
import { seededRng } from "@workspace/simulator";
import type { ConnectSim, SimClock, SimCrowd } from "@workspace/simulator";
import type { Code } from "../feature.ts";
import { chairsOf } from "./chairs.ts";
import type { RoomPlan } from "./chairs.ts";
import { enterNeighbours } from "./entering.ts";
import type { SimPlan } from "./entering.ts";
import { picksOf } from "./picking.ts";
import { seating } from "./seating.ts";

export { LAYOUTS, ROOMS, chairsOf } from "./chairs.ts";
export type { Chair, Chairs, Layout, RoomName, RoomPlan } from "./chairs.ts";
export { DEFAULT_PLAN, easeInOut, enterNeighbours } from "./entering.ts";
export type { SimPlan } from "./entering.ts";
export { STRATEGIES, picksOf } from "./picking.ts";
export type { Strategy } from "./picking.ts";
export { seating } from "./seating.ts";
export type { Direction, Seating } from "./seating.ts";

/** One run: its plan, and who sits mid-room. */
export interface SimRun {
  plan: SimPlan;
  person: string;
}

/** How many sims fill the room's other taken chairs. */
export const simsIn = (plan: RoomPlan) => chairsOf(plan).taken.length - 1;

/**
 * Sims seated around `run().person`, one per other taken chair, each following `enterNeighbours`. A
 * sim's seat follows the order it was added, and `codeOf` is read when it acts.
 */
export function seatMapCrowd(
  connect: ConnectSim,
  run: () => SimRun,
  codeOf: (pid: string) => Code | undefined,
  options: { seed?: number; clock?: SimClock } = {},
): SimCrowd {
  // Everyone's picks, made together, as each sim's policy starts with the same `ids`.
  let made: { ids: ReadonlyArray<string>; picks: ReturnType<typeof picksOf> } | undefined;
  const picksFor = (id: string) => {
    const { ids } = crowd.getState();
    if (made?.ids !== ids) {
      const { plan, person } = run();
      made = {
        ids,
        picks: picksOf(plan, seating(plan, person, ids), ids, seededRng(plan.seed)),
      };
    }
    return made.picks.get(id) ?? [];
  };
  const crowd: SimCrowd = roomCrowd({
    connect,
    policy: (random, id) => enterNeighbours(run().plan, picksFor, codeOf)(random, id),
    ...options,
  });
  return crowd;
}
