import type { Place as StagePlace } from "@workspace/ui/lib/force-layout";
import type { Place } from "../spread.ts";

/** How big the far row looks next to the near one: the smaller, the steeper the perspective. */
const FAR = 0.5;
/** How big the near row's people are, next to those not on the floor. */
const NEAR_SCALE = 1.3;
/** Where the floor lies on the stage, clear of its edges: its far and near rows, and the near one's width. */
const FLOOR = { top: 0.12, bottom: 0.9, width: 0.88 };

/**
 * The map as a floor seen from the back of the audience: its bottom row is nearest, and rows get
 * narrower, closer together and smaller toward its top. Straight lines on the map stay straight.
 */
export function inPerspective<Id>(places: ReadonlyMap<Id, Place>): ReadonlyMap<Id, StagePlace> {
  return new Map(
    [...places].map(([id, { x, y }]) => {
      // Size falls off as one over the distance, and height on the screen goes with size.
      const size = 1 / (1 + (1 - y) * (1 / FAR - 1));
      const down = (size - FAR) / (1 - FAR);
      return [
        id,
        {
          x: 0.5 + (x - 0.5) * size * FLOOR.width,
          y: FLOOR.top + down * (FLOOR.bottom - FLOOR.top),
          scale: size * NEAR_SCALE,
        },
      ];
    }),
  );
}
