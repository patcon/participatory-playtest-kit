import { connectSims, roomCrowd } from "@workspace/room/sims";
import { crowdsByKey } from "@workspace/simulator";
import type { ConnectSim, SimClock, SimCrowd, SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { arrivals } from "../feature.ts";
import type { DataSource, ParticipantAction } from "../feature.ts";
import { arrivalFraction } from "./arrivalSchedule.ts";
import type { ArrivalShape } from "./arrivalSchedule.ts";

export { ARRIVAL_SHAPES, SHAPE_LABELS } from "./arrivalSchedule.ts";
export type { ArrivalShape } from "./arrivalSchedule.ts";

export interface SimPlan {
  people: number;
  durationMs: number;
  shape: ArrivalShape;
  source: DataSource;
}

export const DEFAULT_PLAN: SimPlan = {
  people: 20,
  durationMs: 20_000,
  shape: "bell",
  source: "ready",
};

const READY: ParticipantAction = { type: "ready" };

export function arrivalMs(plan: SimPlan, random: () => number): number {
  return Math.round(arrivalFraction[plan.shape](random) * plan.durationMs);
}

export function readyOnArrival(plan: SimPlan): SimPolicy<ParticipantAction> {
  return (random) => {
    const at = arrivalMs(plan, random);
    let tapped = false;
    return {
      joinAtMs: plan.source === "connected" ? at : undefined,
      act: (tMs) => {
        if (tapped || tMs < at) {
          return [];
        }
        tapped = true;
        return [READY];
      },
    };
  };
}

export function arrivalsCrowd(
  connect: ConnectSim,
  plan: () => SimPlan,
  options: { seed?: number; clock?: SimClock } = {},
): SimCrowd {
  return roomCrowd({
    connect,
    policy: (random, id) => readyOnArrival(plan())(random, id),
    ...options,
  });
}

const sessionSims = crowdsByKey(
  "arrivals",
  (uuid) => {
    let plan = DEFAULT_PLAN;
    const crowd = arrivalsCrowd(connectSims(arrivals, uuid), () => plan);
    return {
      crowd,
      start: (next: SimPlan) => {
        plan = next;
        crowd.start(next.people);
      },
    };
  },
  ({ crowd }) => crowd.stop(),
);

export function useArrivalSims(uuid: string) {
  const { crowd, start } = sessionSims(uuid);
  const state = useCrowd(crowd);
  return { ...state, start, stop: () => crowd.stop() };
}
