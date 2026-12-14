import { seededRandom } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { seating } from "../src/simulation/seating.ts";
import type { Seat } from "../src/simulation/seating.ts";

const sims = (n: number) => Array.from({ length: n }, (_, i) => `sim-${i}`);
const room = seating({ rows: 5, cols: 6 }, "person", sims(29));
const key = ({ row, col }: Seat) => `${row},${col}`;
const keys = (seats: ReadonlyArray<Seat>) => seats.map(key).toSorted();

describe("seating", () => {
  it("puts the person mid-grid and the sims in every other seat, in order", () => {
    expect(room.person).toEqual({ row: 2, col: 3 });
    expect(room.seatOf("person")).toEqual({ row: 2, col: 3 });
    expect(room.seatOf("sim-0")).toEqual({ row: 0, col: 0 });
    expect(room.seatOf("sim-15")).toEqual({ row: 2, col: 4 });
    expect(room.seatOf("sim-28")).toEqual({ row: 4, col: 5 });
    const everyone = Array.from({ length: 30 }, (_, i) =>
      room.pidAt({ row: Math.floor(i / 6), col: i % 6 }),
    );
    expect(new Set(everyone).size).toBe(30);
    for (const pid of everyone) {
      expect(room.pidAt(room.seatOf(pid!)!)).toBe(pid);
    }
  });

  it("seats no one past the room, and leaves seats empty when there are few sims", () => {
    const small = seating({ rows: 2, cols: 2 }, "person", sims(5));
    expect(small.seatOf("sim-3")).toBeUndefined();
    expect(small.pidAt({ row: 2, col: 0 })).toBeUndefined();
    const sparse = seating({ rows: 3, cols: 3 }, "person", sims(2));
    expect(sparse.pidAt({ row: 2, col: 2 })).toBeUndefined();
    expect(sparse.seatOf("person")).toEqual({ row: 1, col: 1 });
  });

  it("faces the front: in front is the row before, left the column before", () => {
    const at = room.person;
    expect(room.toward(at, "front")).toEqual({ row: 1, col: 3 });
    expect(room.toward(at, "behind")).toEqual({ row: 3, col: 3 });
    expect(room.toward(at, "left")).toEqual({ row: 2, col: 2 });
    expect(room.toward(at, "right")).toEqual({ row: 2, col: 4 });
    expect(room.toward({ row: 0, col: 0 }, "front")).toBeUndefined();
    expect(room.toward({ row: 0, col: 0 }, "left")).toBeUndefined();
  });
});

describe("neighbours", () => {
  const random = seededRandom(1);

  it("front-right picks in front, then right, then the other two", () => {
    const picks = room.neighbours({ row: 2, col: 3 }, "front-right", random);
    expect(picks.slice(0, 2)).toEqual([
      { row: 1, col: 3 },
      { row: 2, col: 4 },
    ]);
    expect(keys(picks.slice(2))).toEqual(["2,2", "3,3"]);
    expect(keys(room.neighbours({ row: 0, col: 5 }, "front-right", random))).toEqual([
      "0,4",
      "1,5",
    ]);
    expect(room.neighbours({ row: 4, col: 0 }, "front-right", random)).toEqual([
      { row: 3, col: 0 },
      { row: 4, col: 1 },
    ]);
  });

  it("cardinal picks the four beside, and all adds the diagonals, only seats in the room", () => {
    expect(keys(room.neighbours({ row: 2, col: 3 }, "cardinal", random))).toEqual([
      "1,3",
      "2,2",
      "2,4",
      "3,3",
    ]);
    expect(room.neighbours({ row: 2, col: 3 }, "all", random)).toHaveLength(8);
    expect(keys(room.neighbours({ row: 0, col: 0 }, "all", random))).toEqual(["0,1", "1,0", "1,1"]);
  });

  it("orders the random picks by the sim's own random", () => {
    const orders = new Set(
      Array.from({ length: 20 }, (_, seed) =>
        room.neighbours({ row: 2, col: 3 }, "cardinal", seededRandom(seed)).map(key).join(" "),
      ),
    );
    expect(orders.size).toBeGreaterThan(1);
  });
});
