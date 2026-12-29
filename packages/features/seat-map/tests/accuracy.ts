import { seededRng } from "@workspace/datasets";
import type { Link } from "../src/feature.ts";
import { DEFAULT_PLAN, picksOf, seating, simsIn } from "../src/simulation/index.ts";
import type { Seating, SimPlan } from "../src/simulation/index.ts";
import { findCorners, placesOf } from "../src/spread.ts";
import type { Place } from "../src/spread.ts";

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

/** How far `target` is, squared, from the nearest it can be got to by stretching, turning and moving `places`. */
function squaresOff(places: ReadonlyArray<Place>, target: ReadonlyArray<number>): number {
  const [mx, my, mt] = [
    mean(places.map(({ x }) => x)),
    mean(places.map(({ y }) => y)),
    mean(target),
  ];
  let [xx, xy, yy, xt, yt] = [0, 0, 0, 0, 0];
  for (const [i, place] of places.entries()) {
    const [x, y, t] = [place.x - mx, place.y - my, target[i] - mt];
    xx += x * x;
    xy += x * y;
    yy += y * y;
    xt += x * t;
    yt += y * t;
  }
  const det = xx * yy - xy * xy || 1;
  const [a, b] = [(yy * xt - xy * yt) / det, (xx * yt - xy * xt) / det];
  return places.reduce(
    (sum, { x, y }, i) => sum + (target[i] - mt - a * (x - mx) - b * (y - my)) ** 2,
    0,
  );
}

export interface Accuracy {
  /** The share of those seated who are on the map. */
  mapped: number;
  /** How far from their chair people are drawn, typically, in chairs' widths, once the map's laid over the room as well as it can be. */
  chairsOff: number;
}

/** How well the map that `links` make matches where people really sit. */
export function accuracyOf({ seats, links }: LinkedRoom): Accuracy {
  const corners = findCorners(links);
  const map = corners ? placesOf(links, corners) : new Map<string, Place>();
  const ids = [...map.keys()];
  const places = ids.map((id) => map.get(id)!);
  const chairs = ids.map((id) => seats.seats.get(id)!);
  const off =
    squaresOff(
      places,
      chairs.map(({ x }) => x),
    ) +
    squaresOff(
      places,
      chairs.map(({ y }) => y),
    );
  return {
    mapped: ids.length / seats.seats.size,
    chairsOff: ids.length > 0 ? Math.sqrt(off / ids.length) : Infinity,
  };
}
