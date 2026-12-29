import { seededRng } from "@workspace/datasets";
import type { Link } from "../src/feature.ts";
import { DEFAULT_PLAN, picksOf, seating, simsIn } from "../src/simulation/index.ts";
import type { Seating, SimPlan } from "../src/simulation/index.ts";
import { findCorners, placesOf, waysRound } from "../src/spread.ts";
import type { Corners } from "../src/spread.ts";

export interface LinkedRoom {
  seats: Seating;
  links: ReadonlyArray<Link>;
}

/** A room `plan` says, and the links its sims make, with the person entering codes as they do. */
export function linkedRoom(plan: Partial<SimPlan>): LinkedRoom {
  const whole = { ...DEFAULT_PLAN, ...plan };
  const sims = Array.from({ length: simsIn(whole) }, (_, i) => `sim-${i}`);
  const seats = seating(whole, "person", sims);
  const picks = picksOf(whole, seats, [...seats.seats.keys()], seededRng(whole.seed));
  const links = new Map(
    [...picks].flatMap(([from, theirs]) =>
      theirs.map((to): [string, Link] => {
        const link: Link = from < to ? [from, to] : [to, from];
        return [link.join("|"), link];
      }),
    ),
  );
  return { seats, links: [...links.values()] };
}

const mean = (values: ReadonlyArray<number>) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

/** `values` moved and stretched, all alike, to come as near `target` as they can. */
function laidOver(values: ReadonlyArray<number>, target: ReadonlyArray<number>): Array<number> {
  const [from, to] = [mean(values), mean(target)];
  const spread = mean(values.map((v) => (v - from) ** 2)) || 1;
  const stretch = mean(values.map((v, i) => (v - from) * (target[i] - to))) / spread;
  return values.map((v) => to + (v - from) * stretch);
}

export interface Accuracy {
  /** The share of those seated who are on the map. */
  mapped: number;
  /** How far from their chair people are drawn, typically, in chairs' widths, once the map's laid over the room as well as it can be: turned or flipped, and stretched each way, but not slanted. */
  chairsOff: number;
  /** The share of those on it drawn almost on top of someone. */
  bunched: number;
}

/** Nearer than this, in chairs' widths, two people are drawn almost on top of each other. */
const BUNCHED = 0.4;

/** How well the map that `links` make, this way round, matches where people really sit. */
function matchOf({ seats, links }: LinkedRoom, corners: Corners): Accuracy {
  const map = [...placesOf(links, corners)];
  const chairs = map.map(([id]) => seats.seats.get(id)!);
  const xs = laidOver(
    map.map(([, { x }]) => x),
    chairs.map(({ x }) => x),
  );
  const ys = laidOver(
    map.map(([, { y }]) => y),
    chairs.map(({ y }) => y),
  );
  const near = xs.filter((x, i) =>
    xs.some((other, j) => j !== i && Math.hypot(x - other, ys[i] - ys[j]) < BUNCHED),
  );
  return {
    mapped: map.length / seats.seats.size,
    chairsOff: Math.sqrt(mean(chairs.map(({ x, y }, i) => (x - xs[i]) ** 2 + (y - ys[i]) ** 2))),
    bunched: near.length / map.length,
  };
}

/** How well the map that `links` make matches where people really sit, the way round that does best. */
export function accuracyOf(room: LinkedRoom): Accuracy {
  return waysRound(findCorners(room.links)!)
    .map((corners) => matchOf(room, corners))
    .reduce((best, next) => (next.chairsOff < best.chairsOff ? next : best));
}
