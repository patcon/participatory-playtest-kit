import { z } from "zod";

/** A place on the canvas, as shares of its width and height from the top left: 0 to 1. */
export interface Point {
  x: number;
  y: number;
}

/** Where a phone's finger is, or null while it's lifted. */
export type Touch = Point | null;

const ShareSchema = z.number().min(0).max(1);

/** A touch as the room takes it: one off the canvas is refused. */
export const TouchSchema = z
  .object({ x: ShareSchema, y: ShareSchema })
  .nullable() satisfies z.ZodType<Touch>;

/** A share of the canvas, held to its edges. */
export const share = (v: number) => Math.max(0, Math.min(1, v));

const snap = (v: number) => Math.round(share(v) * 1000) / 1000;

/** `point` as it's sent: kept on the canvas, to a thousandth of its size. */
export function snapPoint({ x, y }: Point): Point {
  return { x: snap(x), y: snap(y) };
}

/** Whether two touches are the same place, or both lifted. */
export function samePlace(a: Touch, b: Touch): boolean {
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y);
}
