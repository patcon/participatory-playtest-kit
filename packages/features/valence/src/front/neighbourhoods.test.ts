import { describe, expect, it } from "vite-plus/test";
import { step } from "./neighbourhoods.ts";
import type { World } from "./neighbourhoods.ts";
import { DEFAULT_TUNING } from "../tuning.ts";

/** A seeded random, so a run lands the same way each time. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

/** The mean distance between the dots of `a` and those of `b` (no dot with itself). */
function meanGap(world: World, a: ReadonlyArray<string>, b: ReadonlyArray<string>) {
  const gaps = a.flatMap((i) =>
    b.flatMap((j) => {
      const p = world.get(i)!;
      const q = world.get(j)!;
      return i === j ? [] : [Math.hypot(p.x - q.x, p.y - q.y)];
    }),
  );
  return gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
}

const ids = (phones: ReadonlyArray<{ id: string }>) => phones.map((p) => p.id);

describe("neighbourhoods", () => {
  const low = Array.from({ length: 12 }, (_, i) => ({ id: `low${i}`, v: -0.8 + i * 0.01 }));
  const high = Array.from({ length: 12 }, (_, i) => ({ id: `high${i}`, v: 0.8 - i * 0.01 }));

  it("gathers phones of like valence and parts unlike ones, on the screen", () => {
    const world: World = new Map();
    const random = seeded(1);
    for (let frame = 0; frame < 600; frame++) {
      step(world, [...low, ...high], 1 / 60, 800, 600, DEFAULT_TUNING, random);
    }
    const within = (meanGap(world, ids(low), ids(low)) + meanGap(world, ids(high), ids(high))) / 2;
    expect(within * 2).toBeLessThan(meanGap(world, ids(low), ids(high)));
    for (const body of world.values()) {
      expect(body.x).toBeGreaterThanOrEqual(0);
      expect(body.x).toBeLessThanOrEqual(800);
      expect(body.y).toBeGreaterThanOrEqual(0);
      expect(body.y).toBeLessThanOrEqual(600);
    }
  });

  it("drops phones that leave and holds still those with no valence", () => {
    const world: World = new Map();
    const random = seeded(2);
    step(world, [...low, { id: "quiet", v: null }], 1 / 60, 800, 600, DEFAULT_TUNING, random);
    const { x, y } = world.get("quiet")!;
    for (let frame = 0; frame < 60; frame++) {
      step(
        world,
        [...low.slice(1), { id: "quiet", v: null }],
        1 / 60,
        800,
        600,
        DEFAULT_TUNING,
        random,
      );
    }
    expect(world.has(low[0].id)).toBe(false);
    expect(world.get("quiet")).toMatchObject({ x, y });
  });

  it("keeps every dot on a screen that gets shorter, those with no valence too", () => {
    const world: World = new Map();
    const random = seeded(3);
    const quiet = Array.from({ length: 12 }, (_, i) => ({ id: `quiet${i}`, v: null }));
    const all = [...low, ...high, ...quiet];
    step(world, all, 1 / 60, 800, 600, DEFAULT_TUNING, random);
    step(world, all, 1 / 60, 800, 300, DEFAULT_TUNING, random);
    expect(Math.max(...[...world.values()].map(({ y }) => y))).toBeLessThanOrEqual(300);
  });
});
