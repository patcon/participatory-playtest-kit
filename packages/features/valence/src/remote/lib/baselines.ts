/**
 * Baselines: where a phone's +1 (high) and −1 (low) are, as calibrated at an emcee's word. Each phone takes how it's held
 * (or where a finger is) at that moment as its own end, and reads between them. Ported from dimensional-reduction-exploration
 * v6.0 (`web/src/remote/valence.ts`), with its fix: valence is how much nearer the phone is to high than to low, not its place
 * along the turn between them (see `baselineValence`).
 */

import { detected, TOUCH_ENDS } from "./valence.ts";
import type { Detection, TiltDetection, Vec } from "./valence.ts";

/** What an emcee asks every phone to do: take its high or low from now, or forget both. */
export type Calibration = "high" | "low" | "reset";

export const CALIBRATIONS: ReadonlyArray<Calibration> = ["high", "low", "reset"];

export function isCalibration(value: unknown): value is Calibration {
  return CALIBRATIONS.some((calibration) => calibration === value);
}

/** A baseline's +1 (`high`) and −1 (`low`), each null until calibrated. */
export interface Ends<T> {
  high: T | null;
  low: T | null;
}

/** A tilt detection's ends, as which way is up then; null for the detection's own. */
export type TiltBaseline = Ends<Vec>;

/** Touch's ends, as a share of the screen's height down from the top; null for the defaults (`TOUCH_ENDS`). */
export type TouchBaseline = Ends<number>;

/** A phone's baselines, one per detection, so switching detection keeps each one's. */
export type Baselines = Record<TiltDetection, TiltBaseline> & { touch: TouchBaseline };

/** Which of a phone's ends are calibrated, for its detection now. */
export interface BaselineStatus {
  high: boolean;
  low: boolean;
}

export const NO_BASELINES: Baselines = {
  flip: { high: null, low: null },
  invert: { high: null, low: null },
  spin: { high: null, low: null },
  touch: { high: null, low: null },
};

/** Each tilt detection's own ends, as which way is up: face down and face up, or upside down and upright. */
const TILT_ENDS: Record<TiltDetection, { low: Vec; high: Vec }> = {
  flip: { high: [0, 0, 1], low: [0, 0, -1] },
  invert: { high: [0, 1, 0], low: [0, -1, 0] },
  spin: { high: [0, 1, 0], low: [0, -1, 0] },
};

/** Tilt ends nearer than this (radians, about 6°) would swing from −1 to +1 on the slightest turn: a calibration is ignored. */
const MIN_TURN = 0.1;
/** Touch ends nearer than this share of the screen would too. */
const MIN_TOUCH_SPAN = 0.05;

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a: Vec, b: Vec) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** The end a calibration doesn't touch, as it stands (the detection's own if not calibrated). */
function otherEnd<T>(set: "high" | "low", baseline: Ends<T>, ends: { low: T; high: T }): T {
  return set === "high" ? (baseline.low ?? ends.low) : (baseline.high ?? ends.high);
}

/** A tilt detection's baseline after `set`, with `up` which way is up now; unchanged with no reading, or too near the other end. */
export function calibrateTilt(
  baseline: TiltBaseline,
  set: Calibration,
  detection: TiltDetection,
  up: Vec | null,
): TiltBaseline {
  if (set === "reset") {
    return { high: null, low: null };
  }
  if (up === null || angle(up, otherEnd(set, baseline, TILT_ENDS[detection])) < MIN_TURN) {
    return baseline;
  }
  return { ...baseline, [set]: up };
}

/** Touch's baseline after `set`, with the finger at (or last at) `y`; unchanged with none, or too near the other end. */
export function calibrateTouch(
  baseline: TouchBaseline,
  set: Calibration,
  y: number | null,
): TouchBaseline {
  if (set === "reset") {
    return { high: null, low: null };
  }
  if (y === null || Math.abs(y - otherEnd(set, baseline, TOUCH_ENDS)) < MIN_TOUCH_SPAN) {
    return baseline;
  }
  return { ...baseline, [set]: y };
}

/**
 * Valence with `up` which way is up: as the detection reads it with neither end calibrated; otherwise between the ends (the
 * detection's own standing in for one that isn't), as (angle from low − angle from high) / angle between them. Along the turn from
 * low to high that runs evenly from −1 to +1, and holds at either past it; held any other way it still reads, and changes
 * smoothly. (v6.0's first version read the phone's place along that turn, and nothing held off it. With ends near opposite, as
 * face up and face down are, the turn is barely defined, so flipping any other way read only ±1 and stuck through the middle.)
 */
export function baselineValence(
  detection: TiltDetection,
  baseline: TiltBaseline,
  up: Vec,
): number | null {
  if (!baseline.low && !baseline.high) {
    return detected(detection, up);
  }
  const low = baseline.low ?? TILT_ENDS[detection].low;
  const high = baseline.high ?? TILT_ENDS[detection].high;
  return clamp((angle(up, low) - angle(up, high)) / angle(low, high));
}

/** Where touch reads +1 (high) and −1 (low), as a share of the screen's height down from the top. */
export interface TouchEnds {
  high: number;
  low: number;
}

/** Touch's ends, as calibrated or the defaults. */
export function touchEnds(baseline: TouchBaseline): TouchEnds {
  return { high: baseline.high ?? TOUCH_ENDS.high, low: baseline.low ?? TOUCH_ENDS.low };
}

/** Valence with a finger at `y` (0 top, 1 bottom): −1 at low, +1 at high, in proportion between, held past either. */
export function touchBaselineValence(baseline: TouchBaseline, y: number): number {
  const { high, low } = touchEnds(baseline);
  return clamp(-1 + (2 * (y - low)) / (high - low));
}

/** The baselines after `set`, for `detection` only, from how the phone is held (`up`) or where the finger is (`fingerY`). */
export function calibrate(
  baselines: Baselines,
  set: Calibration,
  detection: Detection,
  { up, fingerY }: { up: Vec | null; fingerY: number | null },
): Baselines {
  if (detection === "touch") {
    return { ...baselines, touch: calibrateTouch(baselines.touch, set, fingerY) };
  }
  return { ...baselines, [detection]: calibrateTilt(baselines[detection], set, detection, up) };
}

export function statusOf(baselines: Baselines, detection: Detection): BaselineStatus {
  const { high, low } = baselines[detection];
  return { high: high !== null, low: low !== null };
}

function isVec(value: unknown): value is Vec {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

/** A baseline's ends from stored data: each that passes `isEnd`, or none. */
function endsOf<T>(value: unknown, isEnd: (end: unknown) => end is T): Ends<T> {
  if (typeof value !== "object" || value === null) {
    return { high: null, low: null };
  }
  return {
    high: "high" in value && isEnd(value.high) ? value.high : null,
    low: "low" in value && isEnd(value.low) ? value.low : null,
  };
}

const isShare = (value: unknown): value is number =>
  typeof value === "number" && value >= 0 && value <= 1;

/** Baselines as read back from storage, which may be from an older shape or junk: any end that isn't valid is none. */
export function baselinesOf(value: unknown): Baselines {
  if (typeof value !== "object" || value === null) {
    return NO_BASELINES;
  }
  return {
    flip: endsOf("flip" in value ? value.flip : null, isVec),
    invert: endsOf("invert" in value ? value.invert : null, isVec),
    spin: endsOf("spin" in value ? value.spin : null, isVec),
    touch: endsOf("touch" in value ? value.touch : null, isShare),
  };
}
