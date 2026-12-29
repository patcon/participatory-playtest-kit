import { chairsOf } from "./chairs.ts";
import type { Chair, RoomPlan } from "./chairs.ts";

/** Facing the front, left is the audience's left. */
export type Direction = "front" | "behind" | "left" | "right";
export type Diagonal = "front-left" | "front-right" | "behind-left" | "behind-right";

/** One step that way: `x` to the right, `y` to the back. */
const STEPS: Record<Direction | Diagonal, readonly [x: number, y: number]> = {
  front: [0, -1],
  behind: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  "front-left": [-Math.SQRT1_2, -Math.SQRT1_2],
  "front-right": [Math.SQRT1_2, -Math.SQRT1_2],
  "behind-left": [-Math.SQRT1_2, Math.SQRT1_2],
  "behind-right": [Math.SQRT1_2, Math.SQRT1_2],
};

/** How many chairs' widths away someone can be and still be a neighbour, over any empty chairs. */
const REACH = 3.4;
/** How far to the side someone can be, against how far ahead, and still count as that way. */
const SPREAD = 0.7;
/** How much further than the nearest someone can be, ahead and aside together, and be as good a pick. */
const ABOUT_AS_NEAR = 0.4;

/** Who sits where: the person mid-room, and sims in every other taken chair, front to back, left to right. */
export interface Seating {
  person: Chair;
  /** Everyone seated, by pid. */
  seats: ReadonlyMap<string, Chair>;
  /**
   * Who someone would call their neighbour that way, nearest first: over any empty chairs, and more than
   * one when they're about as near, such as the two in front in a staggered room. Those to the side are
   * in the same row, and the rest aren't.
   */
  toward: (pid: string, way: Direction | Diagonal) => Array<string>;
}

/** Seats `person` mid-room and `sims` in the other taken chairs, in order, as many as fit. */
export function seating(plan: RoomPlan, person: string, sims: ReadonlyArray<string>): Seating {
  const chairs = chairsOf(plan);
  let next = 0;
  const seats = new Map(
    chairs.taken.flatMap((chair): Array<[string, Chair]> => {
      const pid = chair === chairs.person ? person : sims[next++];
      return pid === undefined ? [] : [[pid, chair]];
    }),
  );
  return {
    person: chairs.person,
    seats,
    toward: (pid, way) => {
      const from = seats.get(pid);
      if (!from) {
        return [];
      }
      const [stepX, stepY] = STEPS[way];
      const sideways = way === "left" || way === "right";
      const near = [...seats].flatMap(([id, chair]) => {
        const [dx, dy] = [chair.x - from.x, chair.y - from.y];
        const ahead = dx * stepX + dy * stepY;
        const aside = Math.abs(dx * stepY - dy * stepX);
        return (chair.row === from.row) === sideways &&
          ahead > 0 &&
          ahead <= REACH &&
          aside <= ahead * SPREAD
          ? [{ id, distance: ahead + aside }]
          : [];
      });
      const nearest = Math.min(...near.map(({ distance }) => distance));
      return near
        .filter(({ distance }) => distance <= nearest + ABOUT_AS_NEAR)
        .toSorted((a, b) => a.distance - b.distance)
        .map(({ id }) => id);
    },
  };
}
