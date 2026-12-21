import { connectSims, roomCrowd } from "@workspace/room/sims";
import { crowdsByKey, randomDelay } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { counter } from "../feature.ts";
import type { CounterTypes } from "../feature.ts";

type Increment = CounterTypes["actions"]["participant"];

/** The longest and shortest a sim waits between taps, so the count climbs unevenly, as people's does. */
export const TAP_DELAY_MS = { min: 400, max: 3000 };

const INCREMENT: Increment = { type: "increment" };

/** A counter sim taps +1, then waits a random while before the next. */
export const tapper: SimPolicy<Increment> = (random) => {
  let next = randomDelay(TAP_DELAY_MS.min, TAP_DELAY_MS.max, random);
  return {
    act: (tMs) => {
      if (tMs < next) {
        return [];
      }
      next = tMs + randomDelay(TAP_DELAY_MS.min, TAP_DELAY_MS.max, random);
      return [INCREMENT];
    },
  };
};

/** This page's sims for each session, each following `tapper`. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey(
  "counter",
  (uuid) => roomCrowd({ connect: connectSims(counter, uuid), policy: tapper }),
  (crowd) => crowd.stop(),
);

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useCounterSims(uuid: string) {
  const crowd = sessionCrowd(uuid);
  const state = useCrowd(crowd);
  return { ...state, start: (size: number) => crowd.start(size), stop: () => crowd.stop() };
}
