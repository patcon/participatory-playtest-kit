import { connectSims, streamCrowd } from "@workspace/room/sims";
import { crowdsByKey } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { valence } from "../feature.ts";
import { sharedExperience } from "./sharedExperience.ts";

export { sharedExperience } from "./sharedExperience.ts";

/**
 * This page's sims for each session, all watching one shared scene with a seed of its own. They
 * outlive the pane that shows them, until stopped.
 */
const sessionCrowd = crowdsByKey((uuid) =>
  streamCrowd({
    connect: connectSims(valence, uuid),
    policy: sharedExperience(Math.floor(Math.random() * 2 ** 32)),
  }),
);

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useValenceSims(uuid: string) {
  const crowd = sessionCrowd(uuid);
  const state = useCrowd(crowd);
  return { ...state, start: (size: number) => crowd.start(size), stop: () => crowd.stop() };
}
