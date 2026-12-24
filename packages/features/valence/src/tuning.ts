import { z } from "zod";

/** One knob of the neighbourhoods physics: what the emcee's slider calls it, its range, and its default. */
interface Knob {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
}

/**
 * Every knob of the neighbourhoods view, in the order the emcee's sliders list them, with the
 * defaults of the "Valence neighbourhoods" sketch, but for a stronger pull to the centre (its 0.05). Shares are of everyone else, ranked by how near
 * their valence is.
 */
export const KNOBS = {
  attract: {
    label: "Pull towards the nearest (share)",
    min: 0.01,
    max: 0.6,
    step: 0.01,
    value: 0.08,
  },
  repel: { label: "Full push beyond (share)", min: 0.02, max: 1, step: 0.01, value: 0.45 },
  kAttract: { label: "Pull strength", min: 0, max: 3, step: 0.05, value: 0.6 },
  kRepel: { label: "Push strength", min: 0, max: 3, step: 0.05, value: 1.6 },
  minDiff: { label: "Valence gap for a full push", min: 0.01, max: 1.5, step: 0.01, value: 0.3 },
  kick: { label: "Kick apart while diverging", min: 0, max: 10, step: 0.1, value: 4 },
  gain: { label: "Valence speed gain", min: 0.2, max: 8, step: 0.1, value: 2 },
  rest: { label: "Spring length (share of screen)", min: 0.01, max: 0.2, step: 0.005, value: 0.05 },
  collide: { label: "Collision radius (dot radii)", min: 0, max: 6, step: 0.1, value: 2.3 },
  collideForce: { label: "Collision force", min: 0, max: 2, step: 0.05, value: 0.8 },
  friction: { label: "Friction", min: 0.02, max: 0.6, step: 0.01, value: 0.15 },
  centre: { label: "Pull to the centre", min: 0, max: 0.5, step: 0.01, value: 0.25 },
  jitter: { label: "Jitter while moving", min: 0, max: 3, step: 0.05, value: 0.3 },
} satisfies Record<string, Knob>;

export type Tuning = Record<keyof typeof KNOBS, number>;

/** The knobs' keys, in the sliders' order. */
export const KNOB_KEYS = [
  "attract",
  "repel",
  "kAttract",
  "kRepel",
  "minDiff",
  "kick",
  "gain",
  "rest",
  "collide",
  "collideForce",
  "friction",
  "centre",
  "jitter",
] as const satisfies ReadonlyArray<keyof Tuning>;

/** `f` of every knob, by key: spelled out, so a knob missing here fails to type-check. */
function eachKnob<T>(f: (knob: Knob) => T): Record<keyof Tuning, T> {
  return {
    attract: f(KNOBS.attract),
    repel: f(KNOBS.repel),
    kAttract: f(KNOBS.kAttract),
    kRepel: f(KNOBS.kRepel),
    minDiff: f(KNOBS.minDiff),
    kick: f(KNOBS.kick),
    gain: f(KNOBS.gain),
    rest: f(KNOBS.rest),
    collide: f(KNOBS.collide),
    collideForce: f(KNOBS.collideForce),
    friction: f(KNOBS.friction),
    centre: f(KNOBS.centre),
    jitter: f(KNOBS.jitter),
  };
}

export const DEFAULT_TUNING: Tuning = eachKnob(({ value }) => value);

export const TuningSchema = z.object(
  eachKnob(({ min, max }) => z.number().min(min).max(max)),
) satisfies z.ZodType<Tuning>;
