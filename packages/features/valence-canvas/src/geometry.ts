import type { Point, Touch } from "@workspace/touch-canvas";
import { createQuantizer } from "@workspace/valence/feature";
import type { AxisLabels, Levels } from "@workspace/valence/feature";

/** A corner of the canvas with a word: the axis's two ends, and its middle. */
export type Corner = keyof AxisLabels;

/** How far in from the edges the corners' words, and so the ends of the axis, are. */
const INSET = 0.05;
const SPAN = 1 - 2 * INSET;

/** Where each corner's word is: the axis runs from the bottom left to the top right, its middle bottom right. */
export const CORNERS: Record<Corner, Point> = {
  positive: { x: 1 - INSET, y: INSET },
  negative: { x: INSET, y: 1 - INSET },
  neutral: { x: 1 - INSET, y: 1 - INSET },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * How much of each corner is in `point`: its barycentric weights in the corners' triangle, 1 at a
 * corner and summing to 1 anywhere, some below 0 outside the triangle.
 */
function weights({ x, y }: Point): Record<Corner, number> {
  const positive = (CORNERS.neutral.y - y) / SPAN;
  const negative = (CORNERS.neutral.x - x) / SPAN;
  return { positive, negative, neutral: 1 - positive - negative };
}

/** The valence at `point`, from −1 at the negative corner to +1 at the positive one, and 0 at the neutral. */
export function valenceAt(point: Point): number {
  const { positive, negative } = weights(point);
  return clamp(positive - negative, -1, 1);
}

/** The corner `point` is most in. */
export function cornerAt(point: Point): Corner {
  return nearest(weights(point), ALL_CORNERS);
}

const ALL_CORNERS: ReadonlyArray<Corner> = ["positive", "negative", "neutral"];

function nearest(shares: Record<Corner, number>, among: ReadonlyArray<Corner>): Corner {
  return among.reduce((best, corner) => (shares[corner] > shares[best] ? corner : best));
}

/** The valence each corner is. */
const LEVELS: Record<Corner, number> = { positive: 1, negative: -1, neutral: 0 };

/** How much more of another corner a finger must be in to change to it, so one held between two doesn't flicker. */
const HOLD = 0.05;

/**
 * Reads one finger's touches as the valences it sends, at the emcee's `levels`. With a level a word,
 * or only the two ends, it's the word the finger is nearest: snapping `valenceAt` instead would leave
 * the ends only the tips of their corners, and 0 everything between. Finer levels snap `valenceAt`.
 */
export function createValenceReader(levels: Levels): (touch: Touch) => number | null {
  if (levels === null || levels > ALL_CORNERS.length) {
    const quantize = createQuantizer(levels);
    return (touch) => quantize(touch && valenceAt(touch));
  }
  const corners = levels === 2 ? (["positive", "negative"] as const) : ALL_CORNERS;
  let held: Corner | null = null;
  return (touch) => {
    if (touch === null) {
      held = null;
      return null;
    }
    const shares = weights(touch);
    const now = nearest(shares, corners);
    if (held === null || shares[now] - shares[held] > HOLD) {
      held = now;
    }
    return LEVELS[held];
  };
}

/** The word that stands out for a finger at `touch` sending `valence`: at a level a word or fewer, the one it counts as. */
export function wordFor(touch: Touch, valence: number | null, levels: Levels): Corner | null {
  if (touch === null) {
    return null;
  }
  const counted =
    levels !== null && levels <= ALL_CORNERS.length
      ? ALL_CORNERS.find((corner) => LEVELS[corner] === valence)
      : undefined;
  return counted ?? cornerAt(touch);
}

/**
 * One of the points whose valence is `valence`. They make a line across the triangle, from its
 * sides at the neutral corner (`along` 0) to the side joining the axis's ends (`along` 1).
 */
export function pointFor(valence: number, along: number): Point {
  const near = {
    x: 1 - INSET + Math.min(0, valence) * SPAN,
    y: 1 - INSET - Math.max(0, valence) * SPAN,
  };
  const share = (valence + 1) / 2;
  const far = { x: INSET + share * SPAN, y: 1 - INSET - share * SPAN };
  return { x: near.x + (far.x - near.x) * along, y: near.y + (far.y - near.y) * along };
}
