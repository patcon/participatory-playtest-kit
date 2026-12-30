import { offStage } from "@workspace/seat-map/perspective";
import type { Pointer } from "@workspace/seat-map/scrub";
import { CatmullRomCurve3, Vector3 } from "three";
import { STAGE } from "../stage.ts";

/** How long the thumb takes to come back to where it began. */
export const SWEEP_SECONDS = 6.4;

const STEPS = 2000;
/** Bends gentler than this, in turns per screen height, don't speed the thumb up any more. */
const STRAIGHT = 1.2;
const ASPECT = STAGE.width / STAGE.height;

/** A thumb's way over the front's stage, as fractions of it: side to side in arcs, down to the viewer's seat, and back up. */
const path = new CatmullRomCurve3(
  [
    [0.34, 0.25],
    [0.52, 0.2],
    [0.69, 0.28],
    [0.5, 0.36],
    [0.29, 0.46],
    [0.5, 0.48],
    [0.74, 0.56],
    [0.58, 0.69],
    [0.31, 0.66],
    [0.24, 0.42],
  ].map(([x, y]) => new Vector3(x * ASPECT, y, 0)),
  true,
  "centripetal",
);

const points = path.getSpacedPoints(STEPS);

const pointAt = (step: number) => points[(step + STEPS) % STEPS];

/** How sharply the path bends at a step, measured over a few either side. */
function bend(step: number): number {
  const reach = 20;
  const before = pointAt(step)
    .clone()
    .sub(pointAt(step - reach));
  const after = pointAt(step + reach)
    .clone()
    .sub(pointAt(step));
  return before.angleTo(after) / before.length();
}

/**
 * When the thumb reaches each step, from 0 to 1. Hands slow down into a bend by about the cube root of how
 * sharp it is (the "two-thirds power law"), and are quickest through the long arcs.
 */
const reached = [0];
for (let step = 0; step < STEPS; step++) {
  reached.push(reached[step] + Math.cbrt(STRAIGHT + bend(step)));
}
const whole = reached[STEPS];

/** Where on the map the thumb's circle is, `seconds` into the sweep. */
export function thumbAt(seconds: number): Pointer {
  const when = ((seconds / SWEEP_SECONDS) % 1) * whole;
  const step = reached.findLastIndex((time) => time <= when);
  const next = Math.min(step + 1, STEPS);
  const part = next === step ? 0 : (when - reached[step]) / (reached[next] - reached[step]);
  const { x, y } = points[step].clone().lerp(points[next], part);
  return offStage({ x: x / ASPECT, y });
}
