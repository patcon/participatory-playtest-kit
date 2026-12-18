import { knnGraph, leiden, stableCodes } from "@workspace/clustering";

/** One valence a phone sent (−1 to +1, or null for no reading) and when (ms). */
export interface Reading {
  at: number;
  value: number | null;
}

/**
 * Each phone's readings, oldest first, changes only: a phone doesn't resend a value it holds. For
 * a phone holding a value from before the window, the reading that set it must be included, or the
 * phone looks silent.
 */
export type Histories = ReadonlyMap<string, ReadonlyArray<Reading>>;

export interface GroupOptions {
  /** How far back to look from `now` (ms). */
  windowMs: number;
  /** One sample per phone every `stepMs` across the window (ms): the resample rate. */
  stepMs: number;
  /** Neighbours per phone in the kNN graph, the phone itself counted, as scanpy's `n_neighbors`. */
  k: number;
  /** Leiden's resolution: higher makes more, smaller groups. */
  resolution: number;
  /** Leiden's seed, so the same histories always group the same way. */
  seed: number;
}

/**
 * Picked from `scripts/sweep-groups.ts`: k 8 and resolution 0.5 sit on the plateau of mean ARI
 * against the sims' groups with 20 and with 50 sims; the window is the plan's 30 s (longer scores a
 * little higher, but groups would trail the room by longer); the step changes nothing measurable
 * from 100 ms to 2 s, and 500 ms keeps a fast swing for real phones.
 */
export const DEFAULT_GROUP_OPTIONS: GroupOptions = {
  windowMs: 30_000,
  stepMs: 500,
  k: 8,
  resolution: 0.5,
  seed: 0,
};

/** Leiden's whole passes, scanpy's default. */
const ITERATIONS = 2;

/**
 * A phone's valence at each step of the window ending at `now`, or undefined if it had none in it.
 * At each step the phone's value is the last reading at or before it, carried forward, as a held
 * value is. A step with no value, because its latest reading is null (a lifted finger) or comes
 * before its first reading, takes the last value it had before, or failing that its first after: a
 * gap counts as the phone staying where it was, so it neither pulls it towards 0 nor apart.
 */
export function resample(
  readings: ReadonlyArray<Reading>,
  now: number,
  { windowMs, stepMs }: Pick<GroupOptions, "windowMs" | "stepMs">,
): Array<number> | undefined {
  const steps = Math.max(1, Math.floor(windowMs / stepMs));
  const raw: Array<number | null> = [];
  let next = 0;
  let value: number | null = null;
  for (let s = 0; s < steps; s++) {
    const t = now - (steps - 1 - s) * stepMs;
    while (next < readings.length && readings[next].at <= t) {
      value = readings[next++].value;
    }
    raw.push(value);
  }
  const first = raw.find((v) => v !== null);
  if (first === undefined) {
    return undefined;
  }
  let held = first;
  return raw.map((v) => (held = v ?? held));
}

/**
 * Each phone's group, by how its valence moved over the window ending at `now`: each phone's
 * resampled valence is a point, scanpy's kNN graph joins the nearest, and Leiden splits the graph
 * into groups. Codes follow `previous`'s by most shared phones, so a group keeps its code from one
 * run to the next. A phone with no value anywhere in the window gets no group.
 */
export function groupPhones(
  histories: Histories,
  now: number,
  options: GroupOptions = DEFAULT_GROUP_OPTIONS,
  previous: ReadonlyMap<string, number> = new Map(),
): ReadonlyMap<string, number> {
  const ids: Array<string> = [];
  const rows: Array<Array<number>> = [];
  for (const [id, readings] of histories) {
    const row = resample(readings, now, options);
    if (row !== undefined) {
      ids.push(id);
      rows.push(row);
    }
  }
  const dim = rows[0]?.length ?? 0;
  const graph = knnGraph(Float32Array.from(rows.flat()), ids.length, dim, options.k);
  const membership = leiden(graph, {
    resolution: options.resolution,
    iterations: ITERATIONS,
    seed: options.seed,
  });
  return stableCodes(previous, new Map(ids.map((id, i) => [id, membership[i]])));
}
