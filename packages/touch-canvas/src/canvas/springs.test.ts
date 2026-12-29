import { describe, expect, it } from "vite-plus/test";
import { createSprings } from "./springs.ts";

const at = (x: number, y = 0.5) => new Map([["a", { x, y }]]);

/** Where a cursor heading from 0 to 1 is after a tenth of a second, at `fps`. */
const after = (fps: number) => {
  const springs = createSprings();
  springs.aim(at(0));
  springs.aim(at(1));
  // Half a frame over, so rounding doesn't leave either a step short.
  springs.step(1 / 240);
  for (let i = 0; i < fps / 10; i += 1) {
    springs.step(1 / fps);
  }
  return springs.cursors.get("a")!.x;
};

describe("createSprings", () => {
  it("starts a cursor where its finger is, and drops it once lifted or gone", () => {
    const springs = createSprings();
    springs.aim(at(0.3));
    expect(springs.cursors.get("a")).toMatchObject({ x: 0.3, y: 0.5 });
    springs.aim(new Map([["a", null]]));
    expect(springs.cursors.size).toBe(0);
    springs.aim(at(0.3));
    springs.aim(new Map());
    expect(springs.cursors.size).toBe(0);
  });

  it("glides to where the finger moved, then rests there", () => {
    const springs = createSprings();
    springs.aim(at(0));
    expect(springs.step(1 / 60)).toBe(false);
    springs.aim(at(1));
    springs.step(1 / 30);
    const { x } = springs.cursors.get("a")!;
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(1);
    let frames = 0;
    while (springs.step(1 / 60) && frames < 600) {
      frames += 1;
    }
    expect(frames).toBeLessThan(120);
    expect(springs.cursors.get("a")).toMatchObject({ x: 1, y: 0.5 });
  });

  it("goes as far in the same time at any frame rate", () => {
    expect(after(120)).toBeCloseTo(after(60));
  });

  it("does nothing for a map it has already seen", () => {
    const springs = createSprings();
    const touches = at(0.5);
    expect(springs.aim(touches)).toBe(true);
    expect(springs.aim(touches)).toBe(false);
  });

  it("moves once each frame, though frames come a little early or late", () => {
    const springs = createSprings();
    springs.aim(at(0));
    springs.aim(at(1));
    const xs = Array.from({ length: 20 }, (_, i) => {
      springs.step(1 / 60 + (i % 2 === 0 ? -0.001 : 0.001));
      return springs.cursors.get("a")!.x;
    });
    expect(new Set(xs).size).toBe(xs.length);
  });
});
