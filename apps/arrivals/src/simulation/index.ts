import { ACT, answerPing } from "room";
import { connectAgent, crowdsByKey, policyCrowd } from "simulator";
import type { AgentTarget, ConnectSim, SimClock, SimCrowd, SimPolicy } from "simulator";
import { useCrowd } from "simulator/react";
import { arrivals } from "../../shared/arrivals.ts";
import type { ParticipantAction } from "../../shared/arrivals.ts";

const READY: ParticipantAction = { type: "ready" };

/** A stand-in sim: it taps Ready as it joins. Arrivals spread by shape come with the sims' port. */
export const readyOnJoin: SimPolicy<ParticipantAction> = () => {
  let tapped = false;
  return () => {
    if (tapped) {
      return [];
    }
    tapped = true;
    return [READY];
  };
};

/** Sims that join as participants and follow `readyOnJoin`. Give a seed and clock to replay a run. */
export function arrivalsCrowd(
  connect: ConnectSim,
  options: { seed?: number; clock?: SimClock } = {},
): SimCrowd {
  return policyCrowd({
    connect,
    policy: readyOnJoin,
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

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey((uuid) => arrivalsCrowd(connectArrivals(uuid)));

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useArrivalSims(uuid: string) {
  const crowd = sessionCrowd(uuid);
  const state = useCrowd(crowd);
  return { ...state, start: (size: number) => crowd.start(size), stop: () => crowd.stop() };
}
