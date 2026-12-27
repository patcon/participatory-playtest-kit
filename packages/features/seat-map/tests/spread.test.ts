import { seededRng, shuffle } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import type { Link } from "../src/feature.ts";
import { seating } from "../src/simulation/seating.ts";
import type { Seat } from "../src/simulation/seating.ts";
import { canSpread, findCorners, flipped, largestGroup, placesOf, turned } from "../src/spread.ts";
import type { Corners, Place } from "../src/spread.ts";

const linkOf = (a: string, b: string): Link => (a < b ? [a, b] : [b, a]);
const pathOf = (...ids: Array<string>): Array<Link> =>
  ids.slice(1).map((id, i) => linkOf(ids[i], id));

/** A room of rows and columns, everyone linked to those in front, behind and either side, in a mixed-up order. */
function room(rows: number, cols: number, seed = 1) {
  const sims = Array.from({ length: rows * cols - 1 }, (_, i) => `sim-${i}`);
  const seats = seating({ rows, cols }, "person", sims);
  const everyone = ["person", ...sims];
  const links = everyone.flatMap((id) => {
    const seat = seats.seatOf(id)!;
    return (["right", "behind"] as const).flatMap((way) => {
      const next = seats.toward(seat, way);
      return next ? [linkOf(id, seats.pidAt(next)!)] : [];
    });
  });
  const at = (row: number, col: number) => seats.pidAt({ row, col })!;
  const corners: Corners = [at(0, 0), at(0, cols - 1), at(rows - 1, cols - 1), at(rows - 1, 0)];
  return { everyone, seats, corners, links: shuffle(links, seededRng(seed)) };
}

const waysRound = (corners: Corners) => {
  const turns = [corners, turned(corners), turned(turned(corners))];
  turns.push(turned(turns[2]));
  return [...turns, ...turns.map((each) => flipped(each, "horizontal"))];
};

const finite = (places: ReadonlyMap<string, Place>) =>
  [...places.values()].every(({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1);

/** Checks a group too odd to have true corners still gets four, and a spot for each of its people. */
function expectSpread(links: ReadonlyArray<Link>, people: number) {
  const corners = findCorners(links)!;
  expect(new Set(corners).size).toBe(4);
  expect(findCorners(links)).toEqual(corners);
  const places = placesOf(links, corners);
  expect(places.size).toBe(people);
  expect(finite(places)).toBe(true);
  expect(corners.map((id) => places.get(id))).toEqual([
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ]);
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
    it(`finds the corners of ${rows} rows of ${cols}, the longer sides across the screen`, () => {
      for (let seed = 1; seed <= 5; seed++) {
        const { corners, links } = room(rows, cols, seed);
        const found = findCorners(links)!;
        expect(waysRound(corners)).toContainEqual(found);
        if (rows !== cols) {
          const across = new Set([found[0], found[1]]);
          const [a, b, , d] = corners;
          const long = cols > rows ? [a, b] : [a, d];
          expect([0, 2]).toContain(long.filter((id) => across.has(id)).length);
        }
      }
    });

    it(`puts everyone in ${rows} rows of ${cols} in their row and column's order`, () => {
      const { corners, links, everyone, seats } = room(rows, cols);
      const places = placesOf(links, corners);
      const ordered = (side: keyof Place, seat: keyof Seat) =>
        everyone.every((a) =>
          everyone.every(
            (b) =>
              seats.seatOf(a)![seat] >= seats.seatOf(b)![seat] ||
              places.get(a)![side] < places.get(b)![side],
          ),
        );
      expect(ordered("x", "col")).toBe(true);
      expect(ordered("y", "row")).toBe(true);
    });
  }
});

describe("spreading what links there are", () => {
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
    expect(Math.abs(places.get("p0")!.x - places.get("p8")!.x)).toBe(1);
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

describe("spreading again", () => {
  it("keeps the map the way round it was, whichever way that is", () => {
    const { links, corners } = room(5, 6);
    for (const way of waysRound(corners)) {
      expect(findCorners(links, way)).toEqual(way);
    }
  });

  it("keeps it as the missing links are made and the corners move", () => {
    const { links, corners } = room(5, 6);
    const [, b, , d] = corners;
    // Two people a step in from their corners, so finding the true ones moves them.
    const beside = (id: string) => links.find((link) => link.includes(id))!.find((p) => p !== id)!;
    for (const way of waysRound([corners[0], beside(b), corners[2], beside(d)])) {
      const again = findCorners(links, way)!;
      expect(again.indexOf(corners[0])).toBe(way.indexOf(corners[0]));
      expect(again.indexOf(corners[2])).toBe(way.indexOf(corners[2]));
      expect(again.indexOf(b)).toBe(way.indexOf(beside(b)));
    }
  });

  it("starts afresh when a corner is no longer in the largest group", () => {
    const { links } = room(5, 6);
    expect(findCorners(links, ["gone", "sim-1", "sim-2", "sim-3"])).toEqual(findCorners(links));
  });
});
