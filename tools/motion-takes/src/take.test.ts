import { describe, expect, it } from "vite-plus/test";
import { dotsOf, linesOf } from "./take.ts";
import type { Touch } from "./take.ts";

const PAD = { width: 100, height: 200 };
const TOUCHES: Array<Touch> = [
  { at: 0, id: 0, x: 0.1, y: 0.1 },
  { at: 1, id: 1, x: 0.5, y: 0.5 },
  { at: 2, id: 0, x: 0.2, y: 0.1 },
  { at: 3, id: 0, up: true },
  { at: 4, id: 0, x: 0.9, y: 0.9 },
];

describe("drawing touches", () => {
  it("draws a line each time a finger's down, apart from the other fingers'", () => {
    expect(linesOf(TOUCHES, PAD)).toBe("M10 20h0L20 20M50 100h0M90 180h0");
  });

  it("draws only what's between two times", () => {
    expect(linesOf(TOUCHES, PAD, 0.5, 2)).toBe("M50 100h0M20 20h0");
  });

  it("has a dot for each finger that's down at a time", () => {
    expect(dotsOf(TOUCHES, PAD, 2)).toBe("M20 20h0M50 100h0");
    expect(dotsOf(TOUCHES, PAD, 3)).toBe("M50 100h0");
  });
});
