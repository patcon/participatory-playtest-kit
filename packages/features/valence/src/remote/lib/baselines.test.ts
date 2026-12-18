import { describe, expect, it } from "vite-plus/test";
import {
  baselinesOf,
  baselineValence,
  calibrate,
  calibrateTilt,
  calibrateTouch,
  NO_BASELINES,
  statusOf,
  touchBaselineValence,
} from "./baselines.ts";
import type { Vec } from "./valence.ts";

const norm = (v: Vec): Vec => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

const FACE_UP: Vec = [0, 0, 1];
const FACE_DOWN: Vec = [0, 0, -1];

describe("baselineValence", () => {
  it("reads as the detection does with neither end calibrated", () => {
    expect(baselineValence("flip", NO_BASELINES.flip, FACE_UP)).toBeCloseTo(1);
    expect(baselineValence("spin", NO_BASELINES.spin, FACE_UP)).toBeNull();
  });

  // As people hold them: set high face up with the top raised a little, set low face down, a little skewed, never exactly opposite.
  const high = norm([0.05, 0.17, 0.98]);
  const low = norm([-0.1, 0.12, -0.98]);
  const turns = {
    "over sideways": (th) => norm([Math.sin(th), 0.17, Math.cos(th)]),
    "over end to end": (th) => norm([0, Math.sin(th) * 0.98 + 0.17 * Math.cos(th), Math.cos(th)]),
    "over diagonally": (th) => norm([Math.sin(th) * 0.7, 0.17 + Math.sin(th) * 0.7, Math.cos(th)]),
  } satisfies Record<string, (th: number) => Vec>;

  // The bug v6.0 fixed: reading the place along the turn between near-opposite ends stuck at ±1 through the middle.
  it.each(Object.entries(turns))("falls steadily from +1 to −1 when turned %s", (_how, turn) => {
    const vs = Array.from(
      { length: 37 },
      (_, k) => baselineValence("flip", { high, low }, turn((Math.PI * k) / 36)) ?? Number.NaN,
    );
    const steps = vs.slice(1).map((v, k) => v - (vs[k] ?? Number.NaN));
    expect(vs[0]).toBeGreaterThan(0.9);
    expect(vs[36]).toBeLessThan(-0.9);
    expect(steps.every((d) => d <= 0.02)).toBe(true);
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan(0.15);
    expect(vs.some((v) => Math.abs(v) < 0.2)).toBe(true);
  });

  it("stands in the detection's own end for one that isn't calibrated", () => {
    const tilted = norm([0, 0.7, 0.7]);
    expect(baselineValence("flip", { high: tilted, low: null }, tilted)).toBeCloseTo(1);
    expect(baselineValence("flip", { high: tilted, low: null }, FACE_DOWN)).toBeCloseTo(-1);
  });
});

describe("calibrateTilt", () => {
  it("takes which way is up now as the end", () => {
    const tilted = norm([0, 0.5, 0.8]);
    expect(calibrateTilt(NO_BASELINES.flip, "high", "flip", tilted)).toEqual({
      high: tilted,
      low: null,
    });
  });

  it("ignores a calibration with no reading, or too near the other end", () => {
    expect(calibrateTilt(NO_BASELINES.flip, "high", "flip", null)).toEqual(NO_BASELINES.flip);
    expect(calibrateTilt(NO_BASELINES.flip, "high", "flip", FACE_DOWN)).toEqual(NO_BASELINES.flip);
  });

  it("forgets both ends on reset", () => {
    expect(calibrateTilt({ high: FACE_UP, low: FACE_DOWN }, "reset", "flip", FACE_UP)).toEqual(
      NO_BASELINES.flip,
    );
  });
});

describe("touch", () => {
  it.each([
    ["the top", 0, 1],
    ["the high mark", 0.15, 1],
    ["the middle", 0.5, 0],
    ["the low mark", 0.85, -1],
    ["the bottom", 1, -1],
  ])("reads %s by default", (_name, y, expected) => {
    expect(touchBaselineValence(NO_BASELINES.touch, y)).toBeCloseTo(expected);
  });

  it("reads between calibrated ends", () => {
    const baseline = { high: 0.4, low: 0.6 };
    expect(touchBaselineValence(baseline, 0.4)).toBeCloseTo(1);
    expect(touchBaselineValence(baseline, 0.5)).toBeCloseTo(0);
    expect(touchBaselineValence(baseline, 0.9)).toBeCloseTo(-1);
  });

  it("takes where the finger is, unless none or too near the other end", () => {
    expect(calibrateTouch(NO_BASELINES.touch, "low", 0.6)).toEqual({ high: null, low: 0.6 });
    expect(calibrateTouch(NO_BASELINES.touch, "low", null)).toEqual(NO_BASELINES.touch);
    expect(calibrateTouch(NO_BASELINES.touch, "low", 0.17)).toEqual(NO_BASELINES.touch);
  });
});

describe("calibrate", () => {
  it("calibrates only the detection's own baseline", () => {
    const next = calibrate(NO_BASELINES, "high", "invert", { fingerY: 0.3, up: FACE_UP });
    expect(statusOf(next, "invert")).toEqual({ high: true, low: false });
    expect(statusOf(next, "flip")).toEqual({ high: false, low: false });
    expect(statusOf(next, "touch")).toEqual({ high: false, low: false });
  });
});

describe("baselinesOf", () => {
  it("keeps valid ends and drops the rest", () => {
    const stored = { flip: { high: [0, 0, 1], low: "down" }, touch: { high: 0.2, low: 4 } };
    expect(baselinesOf(stored)).toEqual({
      ...NO_BASELINES,
      flip: { high: [0, 0, 1], low: null },
      touch: { high: 0.2, low: null },
    });
  });

  it("reads junk as none", () => {
    expect(baselinesOf(null)).toEqual(NO_BASELINES);
    expect(baselinesOf("x")).toEqual(NO_BASELINES);
  });
});
