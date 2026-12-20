import { describe, expect, it } from "vite-plus/test";
import { adjustedRandIndex } from "../src/index.ts";

describe("adjustedRandIndex", () => {
  it("is 1 for the same grouping under other codes", () => {
    expect(adjustedRandIndex([0, 0, 1, 1, 2], [5, 5, 3, 3, 9])).toBe(1);
  });

  it("matches scikit-learn's adjusted_rand_score", () => {
    // sklearn.metrics.adjusted_rand_score's own examples.
    expect(adjustedRandIndex([0, 0, 1, 1], [0, 0, 1, 2])).toBeCloseTo(4 / 7, 12);
    expect(adjustedRandIndex([0, 0, 0, 0], [0, 1, 2, 3])).toBe(0);
    expect(adjustedRandIndex([0, 0, 1, 1], [0, 1, 0, 1])).toBeCloseTo(-0.5, 12);
  });

  it("is 0 when one side puts everything in one group and the other doesn't", () => {
    expect(adjustedRandIndex([0, 0, 0, 0, 0, 0], [0, 0, 1, 1, 2, 2])).toBe(0);
  });

  it("refuses clusterings of different lengths", () => {
    expect(() => adjustedRandIndex([0, 1], [0])).toThrow(RangeError);
  });
});
