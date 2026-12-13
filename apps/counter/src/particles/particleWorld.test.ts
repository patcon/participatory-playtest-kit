import { describe, expect, it } from "vite-plus/test";
import { apply, createWorld, RING_LIFE_S, step } from "./particleWorld.ts";
import type { Bounds, Particle, World } from "./particleWorld.ts";

const BOUNDS: Bounds = { height: 720, width: 1280 };

/** The same "random" number every time, so where a particle starts and rests is known. */
function always(value: number): () => number {
  return () => value;
}

/** Runs the world on for `seconds`, a frame at a time. */
function run(world: World, seconds: number, reducedMotion = false): World {
  let next = world;
  for (let t = 0; t < seconds; t += 1 / 60) {
    next = step(next, 1 / 60, BOUNDS, reducedMotion);
  }
  return next;
}

function only(world: World): Particle {
  const [particle] = world.particles;
  if (!particle) {
    throw new Error("expected a particle");
  }
  return particle;
}

function inside({ x, y }: Particle): boolean {
  return x >= 0 && x <= BOUNDS.width && y >= 0 && y <= BOUNDS.height;
}

describe("particleWorld", () => {
  it("brings an arrival in from outside an edge to rest inside", () => {
    const world = apply(createWorld(), { id: "a", type: "arrive" }, BOUNDS, always(0.25));
    expect(inside(only(world))).toBe(false);
    const settled = only(run(world, 4));
    expect(inside(settled)).toBe(true);
    expect(settled.opacity).toBe(1);
  });

  it("shows an appearance where it rests, fading in", () => {
    const world = apply(createWorld(), { id: "a", type: "appear" }, BOUNDS, always(0.5));
    expect(inside(only(world))).toBe(true);
    expect(only(world).opacity).toBe(0);
    expect(only(run(world, 1)).opacity).toBe(1);
  });

  it("sends a departure off the nearest edge, then forgets it", () => {
    // Every random number 0.1: resting near the top-left corner, nearer the top.
    const resting = run(apply(createWorld(), { id: "a", type: "appear" }, BOUNDS, always(0.1)), 1);
    const start = only(resting);
    const leaving = apply(resting, { id: "a", type: "depart" }, BOUNDS, always(0.1));
    const moving = only(run(leaving, 0.2));
    expect(start.y).toBeLessThan(start.x);
    expect(moving.y).toBeLessThan(start.y);
    // Straight up, give or take the sideways speed of its drift.
    expect(Math.abs(moving.x - start.x)).toBeLessThan(2);
    expect(run(leaving, 3).particles).toEqual([]);
  });

  it("keeps an arrival's speed when it leaves before it has settled", () => {
    // Every random number 0.25: in from the right edge, heading left.
    const arriving = only(
      run(apply(createWorld(), { id: "a", type: "arrive" }, BOUNDS, always(0.25)), 0.2),
    );
    expect(arriving.vx).toBeLessThan(0);
    const leaving = apply(
      { particles: [arriving], rings: [], time: 0 },
      { id: "a", type: "depart" },
      BOUNDS,
      always(0.25),
    );
    // Nearest the right edge, so pulled right, but still coasting left at first.
    expect(only(run(leaving, 0.05)).x).toBeLessThan(arriving.x);
    expect(run(leaving, 3).particles).toEqual([]);
  });

  it("pulses with a ring that fades away", () => {
    const resting = apply(createWorld(), { id: "a", type: "appear" }, BOUNDS, always(0.5));
    const pulsed = apply(resting, { id: "a", type: "pulse" }, BOUNDS, always(0.5));
    expect(pulsed.rings).toHaveLength(1);
    expect(run(pulsed, RING_LIFE_S + 0.1).rings).toEqual([]);
  });

  it("ignores a pulse or departure for an id with no particle", () => {
    const world = createWorld();
    expect(apply(world, { id: "x", type: "pulse" }, BOUNDS, always(0.5))).toEqual(world);
    expect(apply(world, { id: "x", type: "depart" }, BOUNDS, always(0.5))).toEqual(world);
  });

  it("turns back a particle that arrives again while leaving", () => {
    const resting = run(apply(createWorld(), { id: "a", type: "appear" }, BOUNDS, always(0.5)), 1);
    const leaving = apply(resting, { id: "a", type: "depart" }, BOUNDS, always(0.5));
    const back = apply(run(leaving, 0.1), { id: "a", type: "arrive" }, BOUNDS, always(0.5));
    expect(back.particles).toHaveLength(1);
    expect(only(run(back, 4)).leaving).toBe(false);
    expect(inside(only(run(back, 4)))).toBe(true);
  });

  describe("with reduced motion", () => {
    it("fades an arrival in where it rests, never moving it", () => {
      const world = apply(createWorld(), { id: "a", type: "arrive" }, BOUNDS, always(0.25), true);
      const { x, y } = only(world);
      expect(inside(only(world))).toBe(true);
      const later = only(run(world, 3, true));
      expect([later.x, later.y]).toEqual([x, y]);
      expect(later.opacity).toBe(1);
    });

    it("fades a departure out where it is, then forgets it", () => {
      const resting = run(
        apply(createWorld(), { id: "a", type: "appear" }, BOUNDS, always(0.5), true),
        1,
        true,
      );
      const { x, y } = only(resting);
      const leaving = apply(resting, { id: "a", type: "depart" }, BOUNDS, always(0.5), true);
      const fading = only(run(leaving, 0.1, true));
      expect([fading.x, fading.y]).toEqual([x, y]);
      expect(run(leaving, 2, true).particles).toEqual([]);
    });
  });
});
