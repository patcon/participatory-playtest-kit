import { describe, expect, it } from "vite-plus/test";
import { detected, nextDetection, upOf } from "./valence.ts";
import type { Vec } from "./valence.ts";

function up(beta: number, gamma: number): Vec {
  const vec = upOf(beta, gamma);
  if (!vec) {
    throw new Error("expected a reading");
  }
  return vec;
}

describe("flip", () => {
  it.each([
    ["face up", 0, 0, 1],
    ["face down", 180, 0, -1],
    ["edge on (upright)", 90, 0, 0],
    ["edge on (sideways)", 0, 90, 0],
  ])("reads %s", (_name, beta, gamma, expected) => {
    expect(detected("flip", up(beta, gamma))).toBeCloseTo(expected);
  });
});

describe("invert", () => {
  it("reads upright as +1 and upside down as −1", () => {
    expect(detected("invert", up(90, 0))).toBeCloseTo(1);
    expect(detected("invert", up(-90, 0))).toBeCloseTo(-1);
  });
});

describe("spin", () => {
  it("reads upright as +1 and landscape as 0", () => {
    expect(detected("spin", up(90, 0))).toBeCloseTo(1);
    expect(detected("spin", [1, 0, 0])).toBeCloseTo(0);
  });

  it("is null near flat", () => {
    expect(detected("spin", up(5, 0))).toBeNull();
  });
});

describe("upOf", () => {
  it("is null without beta or gamma", () => {
    expect(upOf(null, 0)).toBeNull();
  });
});

describe("nextDetection", () => {
  it("steps through every detection and wraps around", () => {
    expect(nextDetection("flip")).toBe("invert");
    expect(nextDetection("spin")).toBe("touch");
    expect(nextDetection("touch")).toBe("flip");
  });
});
