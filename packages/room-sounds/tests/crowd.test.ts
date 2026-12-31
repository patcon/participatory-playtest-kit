import { describe, expect, it } from "vite-plus/test";
import { NEXT_S, crowd } from "../src/crowd.ts";

describe("sounds close together", () => {
  it("plays one alone at once, at its full loudness", () => {
    expect(crowd()(1, 10)).toEqual([{ at: 10, gain: 1 }]);
  });

  it("plays only a few of many at once, one after another", () => {
    const turns = crowd()(40, 0);
    expect(turns).toHaveLength(4);
    expect(new Set(turns.map(({ at }) => at)).size).toBe(4);
  });

  it("has one that would land on another wait its turn", () => {
    const next = crowd();
    next(1, 0);
    expect(next(1, 0.03).map(({ at }) => at)).toEqual([NEXT_S]);
    expect(next(1, 1).map(({ at }) => at)).toEqual([1]);
  });

  it("quietens a rush, and is loud again after it", () => {
    const next = crowd();
    const rush = Array.from({ length: 8 }, (_, i) => next(1, i * NEXT_S)).flat();
    expect(rush.at(-1)!.gain).toBeCloseTo(0.5);
    expect(next(1, 5)).toEqual([{ at: 5, gain: 1 }]);
  });
});
