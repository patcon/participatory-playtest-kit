import { ACT, answerPing } from "@workspace/room";
import { connectAgent, policyCrowd } from "@workspace/simulator";
import type { AgentTarget, ConnectSim, SimClock, SimCrowd } from "@workspace/simulator";
import { seatMap } from "../../shared/seatMap.ts";
import type { Code } from "../../shared/seatMap.ts";
import { enterNeighbours } from "./entering.ts";
import type { SimPlan } from "./entering.ts";
import { seating } from "./seating.ts";

export { DEFAULT_PLAN, easeInOut, enterNeighbours } from "./entering.ts";
export type { SimPlan } from "./entering.ts";
export { DIRECTIONS, STRATEGIES, seating } from "./seating.ts";
export type { Direction, Seat, Seating, Strategy } from "./seating.ts";

/** One run: its plan, and who sits mid-grid. */
export interface SimRun {
  plan: SimPlan;
  person: string;
}

/**
 * Sims seated around `run().person`, one per other seat, each following `enterNeighbours`. A
 * sim's seat follows the order it was added, and `codeOf` is read when it acts.
 */
export function seatMapCrowd(
  connect: ConnectSim,
  run: () => SimRun,
  codeOf: (pid: string) => Code | undefined,
  options: { seed?: number; clock?: SimClock } = {},
): SimCrowd {
  const crowd: SimCrowd = policyCrowd({
    connect,
    policy: (random, id) => {
      const { plan, person } = run();
      return enterNeighbours(plan, seating(plan, person, crowd.getState().ids), codeOf)(random, id);
    },
    send: (socket, action) => socket.call(ACT, [action]),
    onMessage: answerPing,
    ...options,
  });
  return crowd;
}

/** Sims connect as /participate does, each its own participant, asking for no views. */
export function connectSeatMap(
  uuid: string,
  target: Pick<AgentTarget, "host" | "protocol"> = {},
): ConnectSim {
  return connectAgent({
    agent: seatMap.name,
    name: uuid,
    query: { role: "participant", views: "none" },
    ...target,
  });
}
