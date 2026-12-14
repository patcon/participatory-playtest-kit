import { ACT, answerPing } from "@workspace/room";
import { connectAgent, crowdsByKey, policyCrowd } from "@workspace/simulator";
import type { AgentTarget, ConnectSim, SimClock, SimCrowd, SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { arrivals } from "../../shared/arrivals.ts";
import type { DataSource, ParticipantAction } from "../../shared/arrivals.ts";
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
  return policyCrowd({
    connect,
    policy: (random, id) => readyOnArrival(plan())(random, id),
    send: (socket, action) => socket.call(ACT, [action]),
    onMessage: answerPing,
    ...options,
  });
}

export function connectArrivals(
  uuid: string,
  target: Pick<AgentTarget, "host" | "protocol"> = {},
): ConnectSim {
  return connectAgent({
    agent: arrivals.name,
    name: uuid,
    query: { role: "participant", views: "none" },
    ...target,
  });
}

const sessionSims = crowdsByKey((uuid) => {
  let plan = DEFAULT_PLAN;
  const crowd = arrivalsCrowd(connectArrivals(uuid), () => plan);
  return {
    crowd,
    start: (next: SimPlan) => {
      plan = next;
      crowd.start(next.people);
    },
  };
});

export function useArrivalSims(uuid: string) {
  const { crowd, start } = sessionSims(uuid);
  const state = useCrowd(crowd);
  return { ...state, start, stop: () => crowd.stop() };
}
