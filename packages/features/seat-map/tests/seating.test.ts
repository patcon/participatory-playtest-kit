import { seededRng } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import {
  DEFAULT_PLAN,
  LAYOUTS,
  chairsOf,
  picksOf,
  seating,
  simsIn,
} from "../src/simulation/index.ts";
import type { RoomPlan, Strategy } from "../src/simulation/index.ts";

const roomOf = (plan: Partial<RoomPlan>): RoomPlan => ({ ...DEFAULT_PLAN, ...plan });

/** A room with every taken chair filled, and who's in the chair at a row and column, if anyone. */
function filled(plan: Partial<RoomPlan>) {
  const whole = roomOf(plan);
  const sims = Array.from({ length: simsIn(whole) }, (_, i) => `sim-${i}`);
  const seats = seating(whole, "person", sims);
  const at = (row: number, col: number) =>
    [...seats.seats].find(([, chair]) => chair.row === row && chair.col === col)?.[0];
  return { seats, sims, at };
}

const small = { rows: 5, cols: 6 };

describe("the chairs", () => {
  it("puts the person mid-room and a sim in every other chair", () => {
    const { seats, at } = filled(small);
    expect(at(2, 3)).toBe("person");
    expect(at(0, 0)).toBe("sim-0");
    expect(seats.seats.size).toBe(30);
  });

  it("leaves the share of chairs empty it's told, never the person's, in other places for another seed", () => {
    for (const layout of LAYOUTS) {
      const rooms = Array.from({ length: 20 }, (_, seed) =>
        chairsOf(roomOf({ layout, empty: 0.5, seed })),
      );
      for (const { all, taken, person } of rooms) {
        expect(all.length - taken.length).toBe(Math.round(all.length / 2));
        expect(taken).toContain(person);
      }
      const seatings = rooms.map(({ taken }) =>
        taken.map(({ row, col }) => `${row},${col}`).join(),
      );
      expect(new Set(seatings).size).toBeGreaterThan(15);
      expect(chairsOf(roomOf({ layout, seed: 4 }))).toEqual(chairsOf(roomOf({ layout, seed: 4 })));
    }
  });

  it("sets a loose room out in rows of different lengths, with no two chairs in one spot", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { all } = chairsOf(roomOf({ layout: "loose", seed }));
      const gaps = all.flatMap((a, i) =>
        all.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
      );
      expect(Math.min(...gaps)).toBeGreaterThan(0.4);
    }
    const lengths = new Set(
      chairsOf(roomOf({ layout: "loose" })).all.map(
        ({ row }, _, all) => all.filter((chair) => chair.row === row).length,
      ),
    );
    expect(lengths.size).toBeGreaterThan(1);
  });
});

describe("who's beside someone", () => {
  it("is the one that way in a grid, and no one past its edge", () => {
    const { seats, at } = filled(small);
    expect(seats.toward("person", "front")).toEqual([at(1, 3)]);
    expect(seats.toward("person", "behind")).toEqual([at(3, 3)]);
    expect(seats.toward("person", "left")).toEqual([at(2, 2)]);
    expect(seats.toward("person", "right")).toEqual([at(2, 4)]);
    expect(seats.toward("person", "front-left")).toEqual([at(1, 2)]);
    expect(seats.toward(at(0, 0)!, "front")).toEqual([]);
    expect(seats.toward(at(0, 0)!, "left")).toEqual([]);
  });

  it("is either of two in front when the rows are staggered", () => {
    const { seats, at } = filled({ ...small, layout: "staggered" });
    expect(new Set(seats.toward("person", "front"))).toEqual(new Set([at(1, 2), at(1, 3)]));
    expect(seats.toward("person", "right")).toEqual([at(2, 4)]);
    expect(seats.toward(at(1, 5)!, "front")).toEqual([at(0, 5)]);
  });

  it("is the next one along over empty chairs", () => {
    let reached = 0;
    for (let seed = 0; seed < 40; seed++) {
      const { seats, at } = filled({ ...small, empty: 0.4, seed });
      const next = [at(2, 4), at(2, 5)].find((pid) => pid !== undefined);
      expect(seats.toward("person", "right")).toEqual(next === undefined ? [] : [next]);
      reached += at(2, 4) === undefined && next !== undefined ? 1 : 0;
    }
    expect(reached).toBeGreaterThan(0);
  });
});

/** Everyone's picks in a room, each as the seats' pids. */
function picked(plan: Partial<RoomPlan>, strategy: Strategy, neighbours = 2, seed = 1) {
  const room = filled(plan);
  return {
    ...room,
    picks: picksOf({ strategy, neighbours }, room.seats, room.sims, seededRng(seed)),
  };
}

describe("whose codes they enter", () => {
  it("is the one in front, then the one on the right, or without those, one of the other two", () => {
    const { picks, at } = picked(small, "front-right");
    expect(picks.get(at(3, 3)!)).toEqual(["person", at(3, 4)]);
    expect(new Set(picks.get(at(0, 5)!))).toEqual(new Set([at(0, 4), at(1, 5)]));
  });

  it("is anyone beside them, or with diagonals, around them, once each", () => {
    const { picks, at } = picked(small, "cardinal", 8);
    expect(picks.get(at(3, 3)!)).toHaveLength(4);
    const all = picked(small, "all", 8).picks.get(at(3, 3)!)!;
    expect(new Set(all).size).toBe(8);
  });

  it("is the whole part of a fractional count always, and one more that often", () => {
    const counts = Array.from({ length: 20 }, (_, seed) => [
      ...picked({ rows: 8, cols: 8 }, "cardinal", 1.7, seed).picks.values(),
    ])
      .flat()
      .map((theirs) => theirs.length);
    expect(new Set(counts)).toEqual(new Set([1, 2]));
    const twos = counts.filter((n) => n === 2).length / counts.length;
    expect(twos).toBeCloseTo(0.7, 1);
  });

  it("is mostly, but not always, someone not yet picked, of two in front", () => {
    let [repeats, choices] = [0, 0];
    for (let seed = 0; seed < 50; seed++) {
      const { picks, seats } = picked({ layout: "staggered" }, "front-right", 1, seed);
      const fronts = [...picks].flatMap(([sim, theirs]) =>
        seats.toward(sim, "front").length > 0 ? theirs : [],
      );
      choices += fronts.length;
      repeats += fronts.length - new Set(fronts).size;
    }
    expect(repeats / choices).toBeGreaterThan(0.02);
    // Picking either at random would repeat about a quarter of them.
    expect(repeats / choices).toBeLessThan(0.2);
  });
});
