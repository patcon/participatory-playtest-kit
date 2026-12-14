import { ACT, answerPing } from "room";
import { connectAgent, crowdsByKey, policyCrowd } from "simulator";
import type { AgentTarget, ConnectSim, SimClock, SimCrowd, SimPolicy } from "simulator";
import { useCrowd } from "simulator/react";
import { arrivals } from "../../shared/arrivals.ts";
import type { DataSource, ParticipantAction } from "../../shared/arrivals.ts";
import { arrivalFraction } from "./arrivalSchedule.ts";
import type { ArrivalShape } from "./arrivalSchedule.ts";

export { ARRIVAL_SHAPES, SHAPE_LABELS } from "./arrivalSchedule.ts";
export type { ArrivalShape } from "./arrivalSchedule.ts";

/** One run of sims: how many, over how long, in what shape, and which count the room keeps. */
export interface SimPlan {
  people: number;
  durationMs: number;
  shape: ArrivalShape;
  /**
   * The room's count source as the run starts. Under `connected` a sim counts once its socket
   * opens, so it opens at its arrival time; under `ready` every sim connects at start and taps
   * Ready at its arrival time.
   */
  source: DataSource;
}

export const DEFAULT_PLAN: SimPlan = {
  people: 20,
  durationMs: 20_000,
  shape: "bell",
  source: "ready",
};

const READY: ParticipantAction = { type: "ready" };

/** When a sim arrives, in ms after the run starts: its first draw, shaped by the plan. */
export function arrivalMs(plan: SimPlan, random: () => number): number {
  return Math.round(arrivalFraction[plan.shape](random) * plan.durationMs);
}

/** A sim draws its arrival time from the plan, then taps Ready once, at that time. */
export function readyOnArrival(plan: SimPlan): SimPolicy<ParticipantAction> {
  return (random) => {
    const at = arrivalMs(plan, random);
    let tapped = false;
    return (tMs) => {
      if (tapped || tMs < at) {
        return [];
      }
      tapped = true;
      return [READY];
    };
  };
}

/**
 * Sims that join as participants and arrive as `plan()` says, read as each run starts. Under
 * `connected` a sim's socket opens at its arrival time, drawn the same as its policy's. Give a
 * seed and clock to replay a run.
 */
export function arrivalsCrowd(
  connect: ConnectSim,
  plan: () => SimPlan,
  options: { seed?: number; clock?: SimClock } = {},
): SimCrowd {
  return policyCrowd({
    connect,
    policy: (random) => readyOnArrival(plan())(random),
    joinAt: (random) => (plan().source === "connected" ? arrivalMs(plan(), random) : 0),
    send: (socket, action) => socket.call(ACT, [action]),
    onMessage: answerPing,
    ...options,
  });
}

/** Sims connect to the session's room as /participate does, each its own participant. */
export function connectArrivals(
  uuid: string,
  target: Pick<AgentTarget, "host" | "protocol"> = {},
): ConnectSim {
  return connectAgent({
    agent: arrivals.name,
    name: uuid,
    query: { role: "participant" },
    ...target,
  });
}

/** This page's sims for each session, and the plan of their run. They outlive the pane that shows them, until stopped. */
const sessionSims = crowdsByKey((uuid) => {
  let plan = DEFAULT_PLAN;
  const crowd = arrivalsCrowd(connectArrivals(uuid), () => plan);
  return {
    crowd,
    /** A fresh run: the running sims leave first. */
    start: (next: SimPlan) => {
      plan = next;
      crowd.start(next.people);
    },
  };
});

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useArrivalSims(uuid: string) {
  const { crowd, start } = sessionSims(uuid);
  const state = useCrowd(crowd);
  return { ...state, start, stop: () => crowd.stop() };
}
