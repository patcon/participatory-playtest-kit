import { seededRng, shuffle } from "@workspace/datasets";
import type { ParticipantId } from "@workspace/room";
import type { Link } from "./feature.ts";

/** Who sits at each corner of the map, clockwise from the top left: which way round the map is. */
export type Corners = readonly [
  topLeft: ParticipantId,
  topRight: ParticipantId,
  bottomRight: ParticipantId,
  bottomLeft: ParticipantId,
];

export type FlipAxis = "horizontal" | "vertical";

/** A spot: on the map, as a fraction of its width and height, 0 being the left or the top; or on a screen, in pixels. */
export interface Place {
  x: number;
  y: number;
}

/** The fewest people with a corner each. */
const CORNERS = 4;

/** Swaps left and right, or top and bottom. */
export function flipped([a, b, c, d]: Corners, axis: FlipAxis): Corners {
  return axis === "horizontal" ? [b, a, d, c] : [d, c, b, a];
}

/** A quarter turn clockwise: the top left goes to the top right. */
export function turned([a, b, c, d]: Corners): Corners {
  return [d, a, b, c];
}

/** Everyone linked, in the order first linked, each with their neighbours. */
function neighboursOf(links: ReadonlyArray<Link>): Map<ParticipantId, Array<ParticipantId>> {
  const neighbours = new Map<ParticipantId, Array<ParticipantId>>();
  const add = (from: ParticipantId, to: ParticipantId) => {
    const known = neighbours.get(from);
    if (known) {
      known.push(to);
    } else {
      neighbours.set(from, [to]);
    }
  };
  for (const [a, b] of links) {
    add(a, b);
    add(b, a);
  }
  return neighbours;
}

/** How many links away each person `from` reaches is, nearest first. */
function stepsFrom(
  from: ParticipantId,
  neighbours: ReadonlyMap<ParticipantId, ReadonlyArray<ParticipantId>>,
): Map<ParticipantId, number> {
  const steps = new Map([[from, 0]]);
  // A map's walk goes on to what's added during it, so this reaches the whole group.
  for (const [at, step] of steps) {
    for (const next of neighbours.get(at) ?? []) {
      if (!steps.has(next)) {
        steps.set(next, step + 1);
      }
    }
  }
  return steps;
}

/** The largest group joined by links, or of equals, the one linked first. */
export function largestGroup(links: ReadonlyArray<Link>): Array<ParticipantId> {
  const neighbours = neighboursOf(links);
  const seen = new Set<ParticipantId>();
  let largest: Array<ParticipantId> = [];
  for (const id of neighbours.keys()) {
    if (!seen.has(id)) {
      const group = [...stepsFrom(id, neighbours).keys()];
      for (const member of group) {
        seen.add(member);
      }
      largest = group.length > largest.length ? group : largest;
    }
  }
  return largest;
}

/** Whether anyone's linked group is big enough to have four corners. */
export const canSpread = (links: ReadonlyArray<Link>) => largestGroup(links).length >= CORNERS;

const POWER_STEPS = 200;

/** A direction through the people's distances, and how much of them it accounts for. */
interface Axis {
  direction: Array<number>;
  strength: number;
}

const dot = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.reduce((sum, x, i) => sum + x * b[i], 0);

const times = (matrix: ReadonlyArray<ReadonlyArray<number>>, v: ReadonlyArray<number>) =>
  matrix.map((row) => dot(row, v));

/** `matrix`'s strongest direction at right angles to `without`, by power iteration, and its strength. */
function strongest(
  matrix: ReadonlyArray<ReadonlyArray<number>>,
  without: ReadonlyArray<ReadonlyArray<number>>,
  seed: number,
): Axis {
  const random = seededRng(seed);
  let direction = matrix.map(() => random() - 0.5);
  for (let step = 0; step < POWER_STEPS; step++) {
    let next = times(matrix, direction);
    for (const other of without) {
      const along = dot(other, next);
      next = next.map((x, i) => x - along * other[i]);
    }
    const length = Math.hypot(...next) || 1;
    direction = next.map((x) => x / length);
  }
  return { direction, strength: dot(direction, times(matrix, direction)) };
}

/**
 * A flat map of people from how far apart they are, by classical multidimensional scaling. An axis
 * the distances don't have, such as a chain's second, is 0 for everyone.
 */
function flatMap(distances: ReadonlyArray<ReadonlyArray<number>>): Array<Place> {
  const n = distances.length;
  const squares = distances.map((row) => row.map((d) => d * d));
  const means = squares.map((row) => row.reduce((sum, d) => sum + d, 0) / n);
  const mean = means.reduce((sum, m) => sum + m, 0) / n;
  const centred = squares.map((row, i) => row.map((d, j) => (means[i] + means[j] - mean - d) / 2));
  const first = strongest(centred, [], 1);
  const second = strongest(centred, [first.direction], 2);
  const axis = ({ direction, strength }: Axis) => {
    const scale = strength > first.strength * 1e-9 ? Math.sqrt(strength) : 0;
    return direction.map((x) => x * scale);
  };
  const [xs, ys] = [axis(first), axis(second)];
  return xs.map((x, i) => ({ x, y: ys[i] }));
}

/** `points` in order round their middle. */
function around(points: ReadonlyArray<number>, map: ReadonlyArray<Place>): Array<number> {
  const x = points.reduce((sum, p) => sum + map[p].x, 0) / points.length;
  const y = points.reduce((sum, p) => sum + map[p].y, 0) / points.length;
  const angle = (p: number) => Math.atan2(map[p].y - y, map[p].x - x);
  return points.toSorted((p, q) => angle(p) - angle(q));
}

/** Just enough for how far apart they are to choose between shapes with no area, such as a chain's. */
const APART = 1e-6;

/** The area of the shape with these corners, plus a little for how far apart they are. */
function sizeOf(corners: ReadonlyArray<number>, map: ReadonlyArray<Place>): number {
  const shape = around(corners, map).map((p) => map[p]);
  let area = 0;
  let apart = 0;
  for (const [i, a] of shape.entries()) {
    const b = shape[(i + 1) % shape.length];
    area += (a.x * b.y - a.y * b.x) / 2;
    apart += shape.reduce((sum, c) => sum + Math.hypot(a.x - c.x, a.y - c.y), 0);
  }
  return Math.abs(area) + apart * APART;
}

const STARTS = 12;

/** Four people, and `sizeOf` the shape they make. */
interface Shape {
  corners: ReadonlyArray<number>;
  size: number;
}

/** Moves one corner at a time to wherever makes the shape larger, until none does. */
function grown(start: ReadonlyArray<number>, map: ReadonlyArray<Place>): Shape {
  let corners = start;
  let size = sizeOf(corners, map);
  for (let growing = true; growing;) {
    growing = false;
    for (let moved = 0; moved < corners.length; moved++) {
      for (let to = 0; to < map.length; to++) {
        const next = corners.includes(to) ? corners : corners.with(moved, to);
        const nextSize = sizeOf(next, map);
        if (nextSize > size + 1e-9) {
          corners = next;
          size = nextSize;
          growing = true;
        }
      }
    }
  }
  return { corners, size };
}

/** The four people making the largest shape on the map, in order round it: the best of a few tries. */
function widest(map: ReadonlyArray<Place>): Array<number> {
  const random = seededRng(3);
  const everyone = Array.from(map.keys());
  const tries = Array.from({ length: STARTS }, () =>
    grown(shuffle(everyone, random).slice(0, CORNERS), map),
  );
  const best = tries.reduce((largest, next) => (next.size > largest.size ? next : largest));
  return around(best.corners, map);
}

/** The eight ways round a map can be. */
export function waysRound(corners: Corners): Array<Corners> {
  const turns = [corners];
  for (let i = 1; i < CORNERS; i++) {
    turns.push(turned(turns[i - 1]));
  }
  return [...turns, ...turns.map((each) => flipped(each, "horizontal"))];
}

/** Whether these are the same corners, whichever way round. */
export const sameCorners = (a: Corners, b: Corners) =>
  waysRound(a).some((way) => way.every((id, i) => id === b[i]));

/**
 * The way round that moves the four least from where they're drawn, `at`, to the corners of a screen this
 * size: each goes to the corner nearest them, as far as all four can while in order round the map.
 */
export function nearestWayRound(
  corners: Corners,
  at: (id: ParticipantId) => Place,
  { width, height }: { width: number; height: number },
): Corners {
  /** The least squares of the distances is the most of this: how far each is toward their own corner. */
  const toward = ([a, b, c, d]: Corners) =>
    width * (at(b).x + at(c).x - at(a).x - at(d).x) +
    height * (at(c).y + at(d).y - at(a).y - at(b).y);
  return waysRound(corners).reduce((best, next) => (toward(next) > toward(best) ? next : best));
}

/**
 * The four people most likely in the corners of the largest group, in order round it, or undefined if it
 * has fewer than four. Links can't say which way round the room is: `nearestWayRound` does, from the
 * screen.
 */
export function findCorners(links: ReadonlyArray<Link>): Corners | undefined {
  const ids = largestGroup(links);
  if (ids.length < CORNERS) {
    return undefined;
  }
  const neighbours = neighboursOf(links);
  const map = flatMap(
    ids.map((from) => {
      const steps = stepsFrom(from, neighbours);
      return ids.map((to) => steps.get(to)!);
    }),
  );
  const [a, b, c, d] = widest(map).map((i) => ids[i]);
  return [a, b, c, d];
}

const SMOOTHING_STEPS = 60;
/** How much a person's own spot counts, against 1 for the middle of their neighbours'. */
const OWN_SPOT = 0.3;

/**
 * Where each person in the corners' group sits on the map. The corners are at its corners; anyone else
 * is placed by how many links they are from each of the four, then evened out with their neighbours.
 * Empty if the corners are no longer joined by links.
 */
export function placesOf(
  links: ReadonlyArray<Link>,
  corners: Corners,
): ReadonlyMap<ParticipantId, Place> {
  const neighbours = neighboursOf(links);
  const steps = corners.map((corner) => stepsFrom(corner, neighbours));
  const group = steps[0];
  if (!corners.every((corner) => group.has(corner))) {
    return new Map();
  }
  /** How far along a side: -1 at its start, 1 at its end. */
  const along = (id: ParticipantId, from: number, to: number) =>
    (steps[from].get(id)! - steps[to].get(id)!) / steps[from].get(corners[to])!;
  const pinned = new Map<ParticipantId, Place>([
    [corners[0], { x: 0, y: 0 }],
    [corners[1], { x: 1, y: 0 }],
    [corners[2], { x: 1, y: 1 }],
    [corners[3], { x: 0, y: 1 }],
  ]);
  const own = new Map(
    [...group.keys()].map((id): [ParticipantId, Place] => [
      id,
      pinned.get(id) ?? {
        x: 0.5 + (along(id, 0, 1) + along(id, 3, 2)) / 4,
        y: 0.5 + (along(id, 0, 3) + along(id, 1, 2)) / 4,
      },
    ]),
  );
  let places = own;
  for (let step = 0; step < SMOOTHING_STEPS; step++) {
    const before = places;
    const evened = (id: ParticipantId, spot: Place, side: keyof Place) => {
      const beside = neighbours.get(id)!;
      const middle = beside.reduce((sum, next) => sum + before.get(next)![side], 0) / beside.length;
      return (OWN_SPOT * spot[side] + middle) / (OWN_SPOT + 1);
    };
    places = new Map(
      [...own].map(([id, spot]) => [
        id,
        pinned.get(id) ?? { x: evened(id, spot, "x"), y: evened(id, spot, "y") },
      ]),
    );
  }
  return places;
}
