import { describe, expect, it } from "vite-plus/test";
import { FOLLOW_MS, followStep } from "./follow.ts";

describe("followStep", () => {
  it("lands where it would in one frame, in two frames of half the length", () => {
    const twice = followStep(followStep(0, 1, 8), 1, 8);
    expect(twice).toBeCloseTo(followStep(0, 1, 16), 10);
  });

  it("closes all but 1/e of the gap in FOLLOW_MS", () => {
    expect(followStep(-1, 1, FOLLOW_MS)).toBeCloseTo(1 - 2 / Math.E, 10);
  });

  it("moves towards the target from either side, never past it", () => {
    expect(followStep(0, 0.5, 16)).toBeGreaterThan(0);
    expect(followStep(0, 0.5, 16)).toBeLessThan(0.5);
    expect(followStep(0, -0.5, 16)).toBeLessThan(0);
    expect(followStep(0, -0.5, 16)).toBeGreaterThan(-0.5);
  });

  it("takes no more than a short frame's step after a long stall", () => {
    expect(followStep(0, 1, 5000)).toBe(followStep(0, 1, 64));
  });

  it("stays put with no time passed", () => {
    expect(followStep(0.3, 1, 0)).toBe(0.3);
  });
});
