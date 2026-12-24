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
  sharedExperience,
} from "./sharedExperience.ts";
export type { SceneOptions } from "./sharedExperience.ts";

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** The levels in a participant view, or undefined for any other frame. */
function levelsOfView(data: unknown): Levels | undefined {
  const message = parseServerMessage(data);
  return message?.type === "room.view"
    ? ValenceSettingsSchema.safeParse(message.view).data?.levels
    : undefined;
}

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

/** Where the sims go: valence's own room, or that of a feature whose participants are valence's phones. */
export interface ValenceSimTarget extends SimTarget {
  feature?: { name: string };
}

/**
 * Sims for session `uuid`'s room. Each start watches a new scene, with a seed of its own and the
 * options it's given. Each sim gets its participant view, as a phone does, and the crowd keeps
 * the emcee's resolution from the latest, every sim snapping its valence to it before sending.
 */
export function valenceCrowd(
  uuid: string,
  { feature = valence, ...target }: ValenceSimTarget = {},
) {
  let scene: SimPolicy<ValenceSample> = sharedExperience(newSeed());
  let levels: Levels | undefined;
  const crowd = streamCrowd({
    connect: connectSims(feature, uuid, { ...target, views: true }),
    policy: (random, id) => snapped(scene(random, id), () => levels),
    onMessage: (data) => {
      levels = levelsOfView(data) ?? levels;
    },
  });
  return {
    crowd,
    start(size: number, options: SceneOptions = {}) {
      scene = sharedExperience(newSeed(), options);
      crowd.start(size);
    },
  };
}

/** This page's sims for each room, by its feature and session. They outlive the pane that shows them, until stopped. */
const roomSims = crowdsByKey(
  "valence",
  (room) => {
    const slash = room.indexOf("/");
    return valenceCrowd(room.slice(slash + 1), { feature: { name: room.slice(0, slash) } });
  },
  ({ crowd }) => crowd.stop(),
);

/**
 * The sims of session `uuid`'s room, valence's own or `feature`'s: reading them doesn't own them, so
 * hiding the pane leaves them running.
 */
export function useValenceSims(uuid: string, feature: { name: string } = valence) {
  const room = roomSims(`${feature.name}/${uuid}`);
  const state = useCrowd(room.crowd);
  return {
    ...state,
    start: (size: number, options: SceneOptions) => room.start(size, options),
    stop: () => room.crowd.stop(),
  };
}

export type ValenceSims = ReturnType<typeof useValenceSims>;
