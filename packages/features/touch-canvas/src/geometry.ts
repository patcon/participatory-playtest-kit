import type { AxisLabels } from "@workspace/valence/feature";

/** A place on the canvas, as shares of its width and height from the top left: 0 to 1. */
export interface Point {
  x: number;
  y: number;
}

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
  const { positive, negative, neutral } = weights(point);
  if (positive >= negative && positive >= neutral) {
    return "positive";
  }
  return negative >= neutral ? "negative" : "neutral";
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

const snap = (v: number) => Math.round(clamp(v, 0, 1) * 1000) / 1000;

/** `point` as it's sent: kept on the canvas, to a thousandth of its size. */
export function snapPoint({ x, y }: Point): Point {
  return { x: snap(x), y: snap(y) };
}
