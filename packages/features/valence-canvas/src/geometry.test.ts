import { describe, expect, it } from "vite-plus/test";
import { CORNERS, cornerAt, pointFor, snapPoint, valenceAt } from "./geometry.ts";

describe("valenceAt", () => {
  it("is +1, −1 and 0 at the corners, and stays there past them", () => {
    expect(valenceAt(CORNERS.positive)).toBeCloseTo(1);
    expect(valenceAt(CORNERS.negative)).toBeCloseTo(-1);
    expect(valenceAt(CORNERS.neutral)).toBeCloseTo(0);
    expect(valenceAt({ x: 1, y: 0 })).toBe(1);
    expect(valenceAt({ x: 0, y: 1 })).toBe(-1);
  });

  it("is halfway along each side of the neutral corner at ±0.5", () => {
    expect(valenceAt({ x: 0.95, y: 0.5 })).toBeCloseTo(0.5);
    expect(valenceAt({ x: 0.5, y: 0.95 })).toBeCloseTo(-0.5);
  });
});

describe("cornerAt", () => {
  it("is the corner a point is nearest", () => {
    expect(cornerAt({ x: 0.9, y: 0.1 })).toBe("positive");
    expect(cornerAt({ x: 0.1, y: 0.9 })).toBe("negative");
    expect(cornerAt({ x: 0.9, y: 0.9 })).toBe("neutral");
  });
});

describe("pointFor", () => {
  it("gives points on the canvas with the valence asked for, wherever along the line", () => {
    for (const valence of [-1, -0.6, 0, 0.25, 1]) {
      for (const along of [0, 0.5, 1]) {
        const point = pointFor(valence, along);
        expect(valenceAt(point)).toBeCloseTo(valence);
        expect(snapPoint(point).x).toBeCloseTo(point.x, 2);
        expect(snapPoint(point).y).toBeCloseTo(point.y, 2);
      }
    }
  });
});

describe("snapPoint", () => {
  it("keeps a point on the canvas, at three decimals", () => {
    expect(snapPoint({ x: -0.2, y: 1.7 })).toEqual({ x: 0, y: 1 });
    expect(snapPoint({ x: 0.12345, y: 0.5 })).toEqual({ x: 0.123, y: 0.5 });
  });
});
