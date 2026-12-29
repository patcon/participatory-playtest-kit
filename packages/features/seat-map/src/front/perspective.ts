import { padded, unpadded } from "@workspace/ui/lib/force-layout";
import type { Place as StagePlace } from "@workspace/ui/lib/force-layout";
import { pointerAt } from "../scrub.ts";
import type { Pointer } from "../scrub.ts";
import type { Place } from "../spread.ts";

/** How big the far row looks next to the near one: the smaller, the steeper the perspective. */
const FAR = 0.5;
/** How big the near row's people are, next to those not on the floor. */
const NEAR_SCALE = 1.3;
/** Where the floor lies on the stage, clear of its edges: its far and near rows, and the near one's width. */
const FLOOR = { top: 0.12, bottom: 0.9, width: 0.88 };

/** A spot on the map, on the floor, and how big things are there next to the near row. */
function onFloor({ x, y }: Place): Place & { size: number } {
  // Size falls off as one over the distance, and height on the screen goes with size.
  const size = 1 / (1 + (1 - y) * (1 / FAR - 1));
  const down = (size - FAR) / (1 - FAR);
  return {
    x: 0.5 + (x - 0.5) * size * FLOOR.width,
    y: FLOOR.top + down * (FLOOR.bottom - FLOOR.top),
    size,
  };
}

/** `onFloor`, undone. Undefined at the horizon and above it, where there's no floor. */
function offFloor({ x, y }: Place): Place | undefined {
  const down = (y - FLOOR.top) / (FLOOR.bottom - FLOOR.top);
  const size = FAR + down * (1 - FAR);
  return size > 0
    ? {
        x: 0.5 + (x - 0.5) / (size * FLOOR.width),
        y: 1 - (1 / size - 1) / (1 / FAR - 1),
      }
    : undefined;
}

/**
 * The map as a floor seen from the back of the audience: its bottom row is nearest, and rows get
 * narrower, closer together and smaller toward its top. Straight lines on the map stay straight.
 */
export function inPerspective<Id>(places: ReadonlyMap<Id, Place>): ReadonlyMap<Id, StagePlace> {
  return new Map(
    [...places].map(([id, place]) => {
      const { x, y, size } = onFloor(place);
      return [id, { x, y, scale: size * NEAR_SCALE }];
    }),
  );
}

/** Where a spot on the map is drawn, as fractions of the whole stage: in perspective, inside the layout's padding. */
export function onStage(place: Place): Place {
  const { x, y } = onFloor(place);
  return { x: padded(x), y: padded(y) };
}

/**
 * `onStage`, undone: the spot on the map under a point on the stage, the same whatever the stage's
 * shape. Null off the floor: above its horizon, or too far past the map.
 */
export function offStage({ x, y }: Place): Pointer {
  const place = offFloor({ x: unpadded(x), y: unpadded(y) });
  return place ? pointerAt(place) : null;
}

const CIRCLE_POINTS = 64;

/** A circle lying on the map, as an outline on the stage: flatter and smaller the further away it is. */
export function circleOnStage(centre: Place, radius: number): Array<Place> {
  return Array.from({ length: CIRCLE_POINTS }, (_, i) => {
    const angle = (i / CIRCLE_POINTS) * 2 * Math.PI;
    return onStage({
      x: centre.x + radius * Math.cos(angle),
      y: centre.y + radius * Math.sin(angle),
    });
  });
}
