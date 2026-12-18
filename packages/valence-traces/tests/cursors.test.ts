import { describe, expect, it } from "vite-plus/test";
import { GROW_FRAMES, growth, reconcile } from "../src/cursors.ts";
import type { Cursor, ShownCursor } from "../src/cursors.ts";

const cursor = (id: string, slot: number): Cursor => ({ id, slot, group: 0 });

function frames(count: number, cursors: Array<Cursor>, from: Array<ShownCursor> = []) {
  let shown = from;
  for (let f = 0; f < count; f++) {
    shown = reconcile(shown, cursors);
  }
  return shown;
}

describe("cursors coming and going", () => {
  it("grows a new cursor in over GROW_FRAMES frames", () => {
    const halfway = frames(GROW_FRAMES / 2, [cursor("a", 0)]);
    expect(growth(halfway[0])).toBeCloseTo(0.25);
    expect(growth(frames(GROW_FRAMES + 1, [cursor("a", 0)])[0])).toBe(1);
  });

  it("shrinks a cursor that's gone away in the slot it had, then drops it", () => {
    const there = frames(GROW_FRAMES + 1, [cursor("a", 0), cursor("b", 1)]);
    const leaving = frames(GROW_FRAMES / 2, [cursor("a", 0)], there);
    expect(leaving.map((s) => s.cursor.id)).toEqual(["a", "b"]);
    expect(leaving[1].cursor.slot).toBe(1);
    expect(leaving[1].slots).toBe(2);
    expect(growth(leaving[1])).toBeCloseTo(0.75);
    expect(frames(GROW_FRAMES + 1, [cursor("a", 0)], there).map((s) => s.cursor.id)).toEqual(["a"]);
  });

  it("grows one back while it's leaving from as far as it had shrunk", () => {
    const there = frames(GROW_FRAMES + 1, [cursor("a", 0)]);
    const leaving = frames(GROW_FRAMES / 2, [], there);
    const back = reconcile(leaving, [cursor("a", 0)]);
    expect(growth(back[0])).toBeGreaterThan(growth(leaving[0]));
    expect(growth(back[0])).toBeLessThan(0.9);
  });

  it("jumps a cursor to a changed slot, keeping its growth", () => {
    const there = frames(GROW_FRAMES + 1, [cursor("a", 0), cursor("b", 1)]);
    const swapped = reconcile(there, [cursor("b", 0), cursor("a", 1)]);
    expect(swapped.map((s) => [s.cursor.id, s.cursor.slot, growth(s)])).toEqual([
      ["b", 0, 1],
      ["a", 1, 1],
    ]);
  });

  it("lays out as many slots as the cursors take, or the highest slot's", () => {
    expect(reconcile([], [cursor("a", 0), cursor("b", 1)])[0].slots).toBe(2);
    expect(reconcile([], [cursor("a", 4)])[0].slots).toBe(5);
  });
});
