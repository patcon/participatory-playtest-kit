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
 * finger lifted while they'd have none. It sends nothing until `levels()` is known.
 */
export function toucher(scene: Scene, levels: () => Levels | undefined): SimPolicy<TouchSample> {
  return (random) => {
    const person = sharedPerson(random, scene);
    const report = createReporter();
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
        const valence = person.valenceAt(crowdMs);
        const along = 0.5 + 0.35 * wave(slow, crowdMs) + 0.1 * wave(quick, crowdMs);
        const samples = report(valence === null ? null : pointFor(valence, along), now);
        return Object.entries(samples).map(([channel, value]) => ({ channel, value }));
      },
    };
  };
}

/** Sims for session `uuid`'s room. Each start watches a new scene. */
export function touchCrowd(uuid: string, target: SimTarget = {}) {
  let levels: Levels | undefined;
  const newPolicy = () => toucher(sharedScene(seededRng(newSeed())), () => levels);
  let policy = newPolicy();
  const crowd = streamCrowd({
    connect: connectSims(valenceCanvas, uuid, { ...target, views: true }),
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
  };
}

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey(
  "valence-canvas",
  (uuid) => touchCrowd(uuid),
  ({ crowd }) => crowd.stop(),
);

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useTouchSims(uuid: string) {
  const session = sessionCrowd(uuid);
  const state = useCrowd(session.crowd);
  return {
    ...state,
    start: (size: number) => session.start(size),
    stop: () => session.crowd.stop(),
  };
}
