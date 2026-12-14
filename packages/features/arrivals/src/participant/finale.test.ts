import { describe, expect, it } from "vite-plus/test";
import { CLIMB_MS, climbAt, FINALE_MS, finaleEnd } from "./finale.ts";

describe("climbAt", () => {
  const fromZero = { from: 0, startedAtMs: 1000, to: 20 };

  it("counts up from 0 to the threshold over the whole climb", () => {
    expect(climbAt(fromZero, 1000)).toEqual({ count: 0, stage: "climb" });
    expect(climbAt(fromZero, 1000 + CLIMB_MS / 2)).toEqual({ count: 10, stage: "climb" });
    expect(climbAt(fromZero, 1000 + CLIMB_MS)).toEqual({ count: 20, stage: "finale" });
  });

  it("takes only its share of the climb from part way", () => {
    const lastStep = { from: 19, startedAtMs: 0, to: 20 };
    expect(climbAt(lastStep, CLIMB_MS / 20 - 1).stage).toBe("climb");
    expect(climbAt(lastStep, CLIMB_MS / 20).stage).toBe("finale");
  });

  it("goes straight to the finale from full, then to the activity once it ends", () => {
    const full = { from: 20, startedAtMs: 0, to: 20 };
    expect(climbAt(full, 0).stage).toBe("finale");
    expect(finaleEnd(full)).toBe(FINALE_MS);
    expect(climbAt(full, FINALE_MS).stage).toBe("activity");
  });

  it("holds at the start before it begins", () => {
    expect(climbAt(fromZero, 0)).toEqual({ count: 0, stage: "climb" });
  });
});
