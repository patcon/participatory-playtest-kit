import { MARGIN, offEdge, towardNearestEdge } from "@workspace/ui/lib/edges";
import type { Bounds } from "@workspace/ui/lib/edges";
import type { ParticleEvent } from "./particleEvents.ts";

export type { Bounds } from "@workspace/ui/lib/edges";

/** One item, as a dot on the screen. */
export interface Particle {
  id: string;
  x: number;
  y: number;
  /** Where it rests, as a fraction of the width and height, so a resize moves it with the screen. */
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  opacity: number;
  /** On its way off the screen, for good. */
  leaving: boolean;
  /** Where it is in its drift, so the dots don't all sway together. */
  phase: number;
}

/** A pulse going out from a particle, `age` seconds old. */
export interface Ring {
  id: string;
  age: number;
}

export interface World {
  particles: ReadonlyArray<Particle>;
  rings: ReadonlyArray<Ring>;
  /** Seconds the world has run, for the drift. */
  time: number;
}

/** How long a pulse's ring lasts. */
export const RING_LIFE_S = 0.9;
/** The share of each side kept clear of resting particles. */
const PADDING = 0.08;
/**
 * The stiffness of the critically damped spring that pulls a particle to where it rests, in radians
 * per second. A spring, not an ease, so a particle keeps its speed when it turns to leave or back.
 */
const SPRING_RATE = 4;
/** How hard a departure speeds up, in pixels per second squared. */
const DEPART_ACCELERATION = 1500;
const DRIFT_PX = 6;
const FADE_S = 0.5;

export function createWorld(): World {
  return { particles: [], rings: [], time: 0 };
}

function home(rng: () => number): Pick<Particle, "homeX" | "homeY" | "phase"> {
  return {
    homeX: PADDING + rng() * (1 - 2 * PADDING),
    homeY: PADDING + rng() * (1 - 2 * PADDING),
    phase: rng() * 2 * Math.PI,
  };
}

function newParticle(id: string, bounds: Bounds, rng: () => number, flyIn: boolean): Particle {
  const rest = home(rng);
  const at = flyIn
    ? offEdge(bounds, rng)
    : { x: rest.homeX * bounds.width, y: rest.homeY * bounds.height };
  return { ...rest, ...at, id, leaving: false, opacity: flyIn ? 1 : 0, vx: 0, vy: 0 };
}

function withParticle(world: World, id: string, change: (particle: Particle) => Particle): World {
  return { ...world, particles: world.particles.map((p) => (p.id === id ? change(p) : p)) };
}

function arrive(
  world: World,
  event: ParticleEvent,
  bounds: Bounds,
  rng: () => number,
  flyIn: boolean,
): World {
  const existing = world.particles.find((p) => p.id === event.id);
  if (existing) {
    // Back before it had gone: the spring turns it round. Already here: nothing to do.
    return existing.leaving
      ? withParticle(world, event.id, (p) => ({ ...p, leaving: false }))
      : world;
  }
  return { ...world, particles: [...world.particles, newParticle(event.id, bounds, rng, flyIn)] };
}

/**
 * The world after `event`. Arrivals fly in from an edge, unless `reducedMotion`, when they fade in
 * where they'll rest, as appearances do. Events for an id with no particle (a pulse, a departure)
 * change nothing.
 */
export function apply(
  world: World,
  event: ParticleEvent,
  bounds: Bounds,
  rng: () => number,
  reducedMotion = false,
): World {
  const known = world.particles.some((p) => p.id === event.id);
  switch (event.type) {
    case "appear":
    case "arrive":
      return arrive(world, event, bounds, rng, event.type === "arrive" && !reducedMotion);
    case "pulse":
      return known ? { ...world, rings: [...world.rings, { age: 0, id: event.id }] } : world;
    case "depart":
      return known ? withParticle(world, event.id, (p) => ({ ...p, leaving: true })) : world;
  }
}

function depart(p: Particle, dt: number, bounds: Bounds): Particle {
  const { dx, dy } = towardNearestEdge(p, bounds);
  const vx = p.vx + dx * DEPART_ACCELERATION * dt;
  const vy = p.vy + dy * DEPART_ACCELERATION * dt;
  return { ...p, vx, vy, x: p.x + vx * dt, y: p.y + vy * dt };
}

/** The spring's acceleration, `gap` short of where it rests at speed `v`. */
function pull(gap: number, v: number): number {
  return SPRING_RATE ** 2 * gap - 2 * SPRING_RATE * v;
}

function settle(p: Particle, dt: number, bounds: Bounds, time: number): Particle {
  const targetX = p.homeX * bounds.width + DRIFT_PX * Math.sin(time * 0.7 + p.phase);
  const targetY = p.homeY * bounds.height + DRIFT_PX * Math.cos(time * 0.6 + p.phase * 1.3);
  const vx = p.vx + pull(targetX - p.x, p.vx) * dt;
  const vy = p.vy + pull(targetY - p.y, p.vy) * dt;
  return {
    ...p,
    opacity: Math.min(1, p.opacity + dt / FADE_S),
    vx,
    vy,
    x: p.x + vx * dt,
    y: p.y + vy * dt,
  };
}

/** Still in the world: departures go once off the screen, or, without motion, once faded out. */
function remains(p: Particle, bounds: Bounds): boolean {
  if (!p.leaving) {
    return true;
  }
  return (
    p.opacity > 0 &&
    p.x > -MARGIN &&
    p.x < bounds.width + MARGIN &&
    p.y > -MARGIN &&
    p.y < bounds.height + MARGIN
  );
}

function moved(
  p: Particle,
  dt: number,
  bounds: Bounds,
  time: number,
  reducedMotion: boolean,
): Particle {
  if (reducedMotion) {
    const fade = (p.leaving ? -dt : dt) / FADE_S;
    return { ...p, opacity: Math.min(1, Math.max(0, p.opacity + fade)) };
  }
  return p.leaving ? depart(p, dt, bounds) : settle(p, dt, bounds, time);
}

/** The world `dt` seconds on. `reducedMotion` keeps every particle where it is, fading instead. */
export function step(world: World, dt: number, bounds: Bounds, reducedMotion = false): World {
  const time = world.time + dt;
  const particles = world.particles
    .map((p) => moved(p, dt, bounds, time, reducedMotion))
    .filter((p) => remains(p, bounds));
  const ids = new Set(particles.map((p) => p.id));
  const rings = world.rings.flatMap((ring) =>
    ring.age + dt < RING_LIFE_S && ids.has(ring.id) ? [{ ...ring, age: ring.age + dt }] : [],
  );
  return { particles, rings, time };
}
