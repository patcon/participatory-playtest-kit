import { parseServerMessage } from "@workspace/room";
import { connectSims, streamCrowd } from "@workspace/room/sims";
import type { SimTarget } from "@workspace/room/sims";
import { crowdsByKey, seededRng } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { sharedPerson, sharedScene } from "@workspace/valence/simulation";
import type { Scene } from "@workspace/valence/simulation";
import { createReporter, ParticipantViewSchema, pointFor, valenceCanvas } from "../feature.ts";
import type { ParticipantView } from "../feature.ts";

type Levels = ParticipantView["levels"];

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** One channel a sim's touch changed, as `streamCrowd` takes it. */
export interface TouchSample {
  channel: string;
  value: unknown;
}

/**
 * A sim touching the canvas as one of valence's people, watching `scene` with everyone else: at
 * the valence they'd have, wandering slowly among the places on the canvas that have it, its
 * finger lifted while they'd have none, unless `alwaysTouching()`, when it stays at the last they
 * had. It sends nothing until `levels()` is known.
 */
export function toucher(
  scene: Scene,
  levels: () => Levels | undefined,
  alwaysTouching: () => boolean = () => false,
): SimPolicy<TouchSample> {
  return (random) => {
    const person = sharedPerson(random, scene);
    const report = createReporter();
    let last = 0;
    const [slow, quick] = [
      { hz: 0.03 + 0.05 * random(), phase: random() },
      { hz: 0.12 + 0.1 * random(), phase: random() },
    ];
    const wave = ({ hz, phase }: typeof slow, ms: number) =>
      Math.sin(2 * Math.PI * ((hz * ms) / 1000 + phase));
    return {
      joinAtMs: person.joinAtMs,
      act: (_tMs, crowdMs) => {
        const now = levels();
        if (now === undefined) {
          return [];
        }
        const felt = person.valenceAt(crowdMs);
        last = felt ?? last;
        const valence = alwaysTouching() ? last : felt;
        const along = 0.5 + 0.35 * wave(slow, crowdMs) + 0.1 * wave(quick, crowdMs);
        const samples = report(valence === null ? null : pointFor(valence, along), now);
        return Object.entries(samples).map(([channel, value]) => ({ channel, value }));
      },
    };
  };
}

export interface TouchCrowdOptions extends SimTarget {
  /** Whose room they join: the valence canvas's own, or that of a feature whose phones touch the same canvas. */
  feature?: { name: string };
  /** The resolution they touch at, in a room whose phones all have the one; else the emcee's, from each sim's view. */
  levels?: Levels;
}

/** Sims for session `uuid`'s room. Each start watches a new scene. */
export function touchCrowd(
  uuid: string,
  { feature = valenceCanvas, levels: fixed, ...target }: TouchCrowdOptions = {},
) {
  let levels = fixed;
  let alwaysTouching = false;
  const newPolicy = () =>
    toucher(
      sharedScene(seededRng(newSeed())),
      () => levels,
      () => alwaysTouching,
    );
  let policy = newPolicy();
  const crowd = streamCrowd({
    connect: connectSims(feature, uuid, { ...target, views: fixed === undefined }),
    policy: (random, id) => policy(random, id),
    onMessage: (data) => {
      const message = parseServerMessage(data);
      if (message?.type === "room.view") {
        const view = ParticipantViewSchema.safeParse(message.view);
        // Null is a resolution too: full precision.
        levels = view.success ? view.data.levels : levels;
      }
    },
  });
  return {
    crowd,
    start(size: number) {
      policy = newPolicy();
      crowd.start(size);
    },
    /** Whether the sims keep their fingers down from now on, those already here too. */
    setAlwaysTouching(on: boolean) {
      alwaysTouching = on;
    },
  };
}

/**
 * A hook for a session's sims, one crowd for each session on this page, `name` theirs alone. They
 * outlive the pane that shows them, until stopped: reading them doesn't own them.
 */
export function touchSims(name: string, options?: TouchCrowdOptions) {
  const sessionCrowd = crowdsByKey(
    name,
    (uuid) => touchCrowd(uuid, options),
    ({ crowd }) => crowd.stop(),
  );
  return function useSessionSims(uuid: string) {
    const session = sessionCrowd(uuid);
    const state = useCrowd(session.crowd);
    return {
      ...state,
      start: (size: number) => session.start(size),
      stop: () => session.crowd.stop(),
      setAlwaysTouching: (on: boolean) => session.setAlwaysTouching(on),
    };
  };
}

/** The session's sims. */
export const useTouchSims = touchSims("valence-canvas");
