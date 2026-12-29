import { seededRng, shuffle } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import type { Link } from "../src/feature.ts";
import { DEFAULT_PLAN, seating } from "../src/simulation/index.ts";
import {
  canSpread,
  findCorners,
  flipped,
  largestGroup,
  nearestWayRound,
  placesOf,
  turned,
  waysRound,
} from "../src/spread.ts";
import type { Corners, Place } from "../src/spread.ts";

const linkOf = (a: string, b: string): Link => (a < b ? [a, b] : [b, a]);
const pathOf = (...ids: Array<string>): Array<Link> =>
  ids.slice(1).map((id, i) => linkOf(ids[i], id));

/** A room of rows and columns, everyone linked to those in front, behind and either side, in a mixed-up order. */
function room(rows: number, cols: number, seed = 1) {
  const sims = Array.from({ length: rows * cols - 1 }, (_, i) => `sim-${i}`);
  const seats = seating({ ...DEFAULT_PLAN, rows, cols }, "person", sims);
  const everyone = [...seats.seats.keys()];
  const links = everyone.flatMap((id) =>
    [...seats.toward(id, "right"), ...seats.toward(id, "behind")].map((next) => linkOf(id, next)),
  );
  const at = (row: number, col: number) => everyone[row * cols + col];
  const corners: Corners = [at(0, 0), at(0, cols - 1), at(rows - 1, cols - 1), at(rows - 1, 0)];
  return { everyone, seats, corners, links: shuffle(links, seededRng(seed)) };
}

const finite = (places: ReadonlyMap<string, Place>) =>
  [...places.values()].every(
    ({ x, y }) => Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) < 0.5 + 1e-9,
  );

/** Checks a group too odd to have true corners still gets four, and a spot for each of its people. */
function expectSpread(links: ReadonlyArray<Link>, people: number) {
  const corners = findCorners(links)!;
  expect(new Set(corners).size).toBe(4);
  expect(findCorners(links)).toEqual(corners);
  const places = placesOf(links, corners);
  expect(places.size).toBe(people);
  expect(finite(places)).toBe(true);
  const spans = (["x", "y"] as const).map((side) => {
    const along = [...places.values()].map((place) => place[side]);
    return Math.max(...along) - Math.min(...along);
  });
  expect(Math.max(...spans)).toBeCloseTo(1);
}

describe("spreading a room with every link made", () => {
  for (const [rows, cols] of [
    [2, 2],
    [3, 3],
    [5, 6],
    [6, 5],
    [3, 8],
    [8, 8],
  ]) {
    it(`finds the corners of ${rows} rows of ${cols}`, () => {
      for (let seed = 1; seed <= 5; seed++) {
        const { corners, links } = room(rows, cols, seed);
        expect(waysRound(corners)).toContainEqual(findCorners(links));
      }
    });

    it(`draws ${rows} rows of ${cols} straight and evenly spaced`, () => {
      const { corners, links, everyone, seats } = room(rows, cols);
      const places = placesOf(links, corners);
      for (const id of everyone) {
        const { row, col } = seats.seats.get(id)!;
        expect(places.get(id)!.x).toBeCloseTo(col / (cols - 1));
        expect(places.get(id)!.y).toBeCloseTo(row / (rows - 1));
      }
    });
  }
});

describe("spreading what links there are", () => {
  it("mirrors and turns with its corners", () => {
    const { links } = room(5, 6);
    const some = links.slice(0, Math.round(links.length * 0.8));
    const corners = findCorners(some)!;
    const places = placesOf(some, corners);
    const mirrored = placesOf(some, flipped(corners, "horizontal"));
    const quarter = placesOf(some, turned(corners));
    for (const [id, { x, y }] of places) {
      expect(mirrored.get(id)!.x).toBeCloseTo(1 - x);
      expect(mirrored.get(id)!.y).toBeCloseTo(y);
      expect(quarter.get(id)!.x).toBeCloseTo(1 - y);
      expect(quarter.get(id)!.y).toBeCloseTo(x);
    }
  });

  it("doesn't pull a corner that's missing out to a square's", () => {
    const { links, corners } = room(5, 6);
    const [gone] = corners;
    const rest = links.filter(([a, b]) => a !== gone && b !== gone);
    const near = Math.min(
      ...[...placesOf(rest, findCorners(rest)!).values()].map(({ x, y }) => x + y),
    );
    expect(near).toBeGreaterThan(0.1);
  });

  it("still gives four corners and everyone a spot with links missing", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { links } = room(5, 6, seed);
      const some = links.slice(0, Math.round(links.length * 0.7));
      expectSpread(some, largestGroup(some).length);
    }
  });

  it("copes with a chain, a star, and everyone linked to everyone", () => {
    const ids = Array.from({ length: 9 }, (_, i) => `p${i}`);
    expectSpread(pathOf(...ids), 9);
    expectSpread(pathOf(...ids.slice(0, 4)), 4);
    expectSpread(pathOf(...ids, "p0"), 9);
    for (const leaves of [3, 8]) {
      expectSpread(
        ids.slice(1, leaves + 1).map((id) => linkOf("p0", id)),
        leaves + 1,
      );
    }
    expectSpread(
      ids.flatMap((a, i) => ids.slice(i + 1).map((b) => linkOf(a, b))),
      9,
    );
  });

  it("puts a chain's ends at opposite sides", () => {
    const ids = Array.from({ length: 9 }, (_, i) => `p${i}`);
    const links = pathOf(...ids);
    const places = placesOf(links, findCorners(links)!);
    const [first, last] = [places.get("p0")!, places.get("p8")!];
    expect(Math.max(Math.abs(first.x - last.x), Math.abs(first.y - last.y))).toBeCloseTo(1);
  });

  it("spreads the largest group, or of equals the one linked first, and leaves the rest be", () => {
    const small = pathOf("a", "b", "c", "d");
    const large = pathOf("v", "w", "x", "y", "z");
    expect(new Set(largestGroup([...small, ...large]))).toEqual(new Set(["v", "w", "x", "y", "z"]));
    const other = pathOf("e", "f", "g", "h");
    expect(new Set(largestGroup([...small, ...other]))).toEqual(new Set(["a", "b", "c", "d"]));
    const links = [...small, ...large];
    expect(placesOf(links, findCorners(links)!).has("a")).toBe(false);
  });

  it("needs four people linked together", () => {
    const three = pathOf("a", "b", "c");
    expect(findCorners([])).toBeUndefined();
    expect(findCorners([...three, ...pathOf("x", "y")])).toBeUndefined();
    expect(canSpread(three)).toBe(false);
    expect(canSpread(pathOf("a", "b", "c", "d"))).toBe(true);
  });

  it("gives someone who links after the spread a spot, and no one one once the corners part", () => {
    const { links, corners } = room(3, 4);
    const later = [...links, linkOf("late", corners[0])];
    expect(placesOf(links, corners).has("late")).toBe(false);
    expect(placesOf(later, corners).has("late")).toBe(true);
    expect(placesOf(pathOf("a", "b"), ["a", "b", "c", "d"]).size).toBe(0);
  });
});

/** The four drawn in the middle of a wide screen, as a small shape a little askew. */
const drawn = (way: ReadonlyArray<string>) => (id: string) =>
  [
    { x: 610, y: 260 },
    { x: 690, y: 270 },
    { x: 680, y: 340 },
    { x: 600, y: 330 },
  ][way.indexOf(id)];

describe("which way round", () => {
  const corners: Corners = ["a", "b", "c", "d"];
  const screen = { width: 1280, height: 600 };
  it("pulls each to the screen's corner nearest where they're drawn, whichever way that is", () => {
    for (const way of waysRound(corners)) {
      expect(nearestWayRound(corners, drawn(way), screen)).toEqual(way);
    }
  });

  it("keeps the four in order round the map when two are nearest the same corner", () => {
    const at = new Map([
      ["a", { x: 0, y: 0 }],
      ["b", { x: 10, y: 5 }],
      ["c", { x: 900, y: 600 }],
      ["d", { x: 0, y: 500 }],
    ]);
    const way = nearestWayRound(corners, (id) => at.get(id)!, screen);
    expect(way).toEqual(["a", "b", "c", "d"]);
  });
});
