import type { StreamSample } from "@workspace/room";
import { connectSims, streamCrowd } from "@workspace/room/sims";
import type { SimTarget } from "@workspace/room/sims";
import { crowdsByKey, randomDelay } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { createReporter, imageCanvas } from "../feature.ts";
import type { ImageCanvasTypes, Point } from "../feature.ts";

/** How many spots a crowd gathers at, and how far from one a finger lands, as a share of the picture. */
const SPOTS = 4;
const SPREAD = 0.08;
/** The longest and shortest a finger stays at a spot, or lifted, before the next. */
const STAY_MS = { min: 1500, max: 6000 };
/** The chance that it lifts rather than stays down. */
const LIFTED = 0.2;
/** How much of the way to its spot a finger goes each tick. */
const EASE = 0.15;

/** Spots on a picture that a whole crowd is drawn to, clear of its edges. */
export function sharedSpots(random: () => number): ReadonlyArray<Point> {
  const inside = () => 0.15 + 0.7 * random();
  return Array.from({ length: SPOTS }, () => ({ x: inside(), y: inside() }));
}

/** A sim whose finger wanders from one of `spots()` to another, lifted now and then. */
export function toucher(
  spots: () => ReadonlyArray<Point>,
): SimPolicy<StreamSample<ImageCanvasTypes>> {
  return (random) => {
    const all = spots();
    const near = () => {
      const { x, y } = all[Math.floor(random() * all.length)];
      const off = () => SPREAD * (2 * random() - 1);
      return { x: x + off(), y: y + off() };
    };
    const report = createReporter();
    let at = near();
    let to = at;
    let lifted = false;
    let nextMs = randomDelay(STAY_MS.min, STAY_MS.max, random);
    return {
      act: (tMs) => {
        if (tMs >= nextMs) {
          nextMs = tMs + randomDelay(STAY_MS.min, STAY_MS.max, random);
          to = near();
          lifted = random() < LIFTED;
        }
        at = { x: at.x + EASE * (to.x - at.x), y: at.y + EASE * (to.y - at.y) };
        const said = report(lifted ? null : at);
        return said ? [{ channel: "touch", value: said.touch }] : [];
      },
    };
  };
}

/** Sims for session `uuid`'s room. Each start is drawn to new spots. */
export function touchCrowd(uuid: string, target: SimTarget = {}) {
  let spots = sharedSpots(Math.random);
  const crowd = streamCrowd({
    connect: connectSims(imageCanvas, uuid, target),
    policy: toucher(() => spots),
  });
  return {
    crowd,
    start(size: number) {
      spots = sharedSpots(Math.random);
      crowd.start(size);
    },
  };
}

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey(
  "image-canvas",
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
