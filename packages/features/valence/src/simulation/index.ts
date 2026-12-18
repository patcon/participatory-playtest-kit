import { connectSims, streamCrowd } from "@workspace/room/sims";
import { crowdsByKey } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { valence } from "../feature.ts";
import { sharedExperience } from "./sharedExperience.ts";
import type { SceneOptions, ValenceSample } from "./sharedExperience.ts";

export {
  DEFAULT_GROUPS,
  DEFAULT_MOMENT_GAP_MS,
  MAX_GROUPS,
  sharedExperience,
} from "./sharedExperience.ts";
export type { SceneOptions } from "./sharedExperience.ts";

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/**
 * This page's sims for each session. Each start watches a new scene, with a seed of its own and
 * the options it's given. They outlive the pane that shows them, until stopped.
 */
const sessionCrowd = crowdsByKey((uuid) => {
  let scene: SimPolicy<ValenceSample> = sharedExperience(newSeed());
  const crowd = streamCrowd({
    connect: connectSims(valence, uuid),
    policy: (random, id) => scene(random, id),
  });
  return {
    crowd,
    start(size: number, options: SceneOptions) {
      scene = sharedExperience(newSeed(), options);
      crowd.start(size);
    },
  };
});

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useValenceSims(uuid: string) {
  const session = sessionCrowd(uuid);
  const state = useCrowd(session.crowd);
  return {
    ...state,
    start: (size: number, options: SceneOptions) => session.start(size, options),
    stop: () => session.crowd.stop(),
  };
}
