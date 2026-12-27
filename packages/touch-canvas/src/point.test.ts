import { describe, expect, it } from "vite-plus/test";
import { samePlace, snapPoint, TouchSchema } from "./point.ts";

describe("snapPoint", () => {
  it("keeps a point on the canvas, at three decimals", () => {
    expect(snapPoint({ x: -0.2, y: 1.7 })).toEqual({ x: 0, y: 1 });
    expect(snapPoint({ x: 0.12345, y: 0.5 })).toEqual({ x: 0.123, y: 0.5 });
  });
});

describe("samePlace", () => {
  it("compares places, and a lifted finger only with another", () => {
    expect(samePlace({ x: 0.1, y: 0.2 }, { x: 0.1, y: 0.2 })).toBe(true);
    expect(samePlace({ x: 0.1, y: 0.2 }, { x: 0.1, y: 0.3 })).toBe(false);
    expect(samePlace(null, null)).toBe(true);
    expect(samePlace({ x: 0, y: 0 }, null)).toBe(false);
  });
});

describe("TouchSchema", () => {
  it("takes a place on the canvas or a lifted finger, and refuses a place off it", () => {
    expect(TouchSchema.safeParse({ x: 0, y: 1 }).success).toBe(true);
    expect(TouchSchema.safeParse(null).success).toBe(true);
    expect(TouchSchema.safeParse({ x: 1.2, y: 0.5 }).success).toBe(false);
  });
});
