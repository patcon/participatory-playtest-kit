import { parseServerMessage } from "@workspace/room";
import { connectSims, streamCrowd } from "@workspace/room/sims";
import type { SimTarget } from "@workspace/room/sims";
import { crowdsByKey } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { createQuantizer, valence, ValenceSettingsSchema } from "../feature.ts";
import type { Levels } from "../feature.ts";
import { sharedExperience } from "./sharedExperience.ts";
import type { SceneOptions, ValenceSample } from "./sharedExperience.ts";

export {
  DEFAULT_GROUPS,
  DEFAULT_MOMENT_GAP_MS,
  MAX_GROUPS,
  phoneSim,
  sharedExperience,
  sharedPerson,
  sharedScene,
} from "./sharedExperience.ts";
export type { Moment, Scene, SceneOptions, ValenceSample } from "./sharedExperience.ts";

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/**
 * One sim's samples with each valence snapped to `levels()` as a phone snaps it, sending only
 * changes; none until `levels()` is known.
 */
function snapped(
  sim: ReturnType<SimPolicy<ValenceSample>>,
  levels: () => Levels | undefined,
): ReturnType<SimPolicy<ValenceSample>> {
  let quantizer: { levels: Levels; quantize: ReturnType<typeof createQuantizer> } | undefined;
  let sent: ValenceSample["value"] | undefined;
  return {
    ...sim,
    act: (tMs, crowdMs) =>
      sim.act(tMs, crowdMs).flatMap((sample): Array<ValenceSample> => {
        if (sample.channel !== "valence") {
          return [sample];
        }
        const now = levels();
        if (now === undefined) {
          return [];
        }
        if (quantizer?.levels !== now) {
          quantizer = { levels: now, quantize: createQuantizer(now) };
        }
        const value = quantizer.quantize(sample.value);
        if (value === sent) {
          return [];
        }
        sent = value;
        return [{ ...sample, value }];
      }),
  };
}

export interface PhoneCrowdOptions extends SimTarget {
  /** Whose room they join: valence's own, or that of a feature whose participants are valence's phones. */
  feature?: { name: string };
  /** Hears each participant view the sims get, for a policy that goes by more than valence's settings. */
  onView?: (view: unknown) => void;
}

/**
 * Sims for session `uuid`'s room, each a phone following `policy`. Each gets its participant view,
 * as a phone does, and the crowd keeps the emcee's resolution from the latest, every sim snapping
 * its valence to it before sending.
 */
export function phoneCrowd(
  uuid: string,
  policy: SimPolicy<ValenceSample>,
  { feature = valence, onView, ...target }: PhoneCrowdOptions = {},
) {
  let levels: Levels | undefined;
  return streamCrowd({
    connect: connectSims(feature, uuid, { ...target, views: true }),
    policy: (random, id) => snapped(policy(random, id), () => levels),
    onMessage: (data) => {
      const message = parseServerMessage(data);
      if (message?.type === "room.view") {
        const settings = ValenceSettingsSchema.safeParse(message.view);
        // Null is a resolution too: full precision.
        levels = settings.success ? settings.data.levels : levels;
        onView?.(message.view);
      }
    },
  });
}

/** Sims for session `uuid`'s room. Each start watches a new scene, with a seed of its own and the options it's given. */
export function valenceCrowd(uuid: string, target: SimTarget = {}) {
  let scene: SimPolicy<ValenceSample> = sharedExperience(newSeed());
  const crowd = phoneCrowd(uuid, (random, id) => scene(random, id), target);
  return {
    crowd,
    start(size: number, options: SceneOptions = {}) {
      scene = sharedExperience(newSeed(), options);
      crowd.start(size);
    },
  };
}

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey(
  "valence",
  (uuid) => valenceCrowd(uuid),
  ({ crowd }) => crowd.stop(),
);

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
