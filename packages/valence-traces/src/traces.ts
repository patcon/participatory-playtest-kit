/**
 * Recent valence for every participant, one sample each at a fixed rate, in a ring per participant: the visualiser
 * draws trails from it. NaN is no reading. A participant's row is kept until a whole ring has passed without a
 * reading from them, so a trail outlives its cursor, and is then given to the next one who needs a row.
 */
export interface Traces {
  /** Samples a second. */
  readonly rate: number;
  /** Samples kept per participant. */
  readonly capacity: number;
  /** Samples written so far; the newest is `head - 1`. */
  head: number;
  /** `rows × capacity`, sample `t` of row `r` at `r * capacity + t % capacity`. */
  valence: Float32Array;
  /** Each participant's row. */
  readonly rows: Map<string, number>;
  /** The sample each row last had a reading at. */
  lastSeen: Float64Array;
}

/** A ring holding `seconds` of valence at `rate` samples a second, with room for `rows` participants before it grows. */
export function createTraces({
  rate,
  seconds,
  rows = 32,
}: {
  rate: number;
  seconds: number;
  rows?: number;
}): Traces {
  const capacity = Math.max(2, Math.ceil(rate * seconds) + 1);
  return {
    rate,
    capacity,
    head: 0,
    valence: new Float32Array(rows * capacity).fill(Number.NaN),
    rows: new Map(),
    lastSeen: new Float64Array(rows).fill(Number.NEGATIVE_INFINITY),
  };
}

/**
 * Writes one sample: each participant's valence in `readings` (NaN for none), and NaN for every other row. Call it
 * at the ring's rate.
 */
export function writeTraces(traces: Traces, readings: ReadonlyMap<string, number>): void {
  const t = traces.head;
  const { capacity, rows } = traces;
  for (const [id, row] of rows) {
    if (t - traces.lastSeen[row] >= capacity) {
      rows.delete(id);
    }
  }
  for (const [id, v] of readings) {
    if (!rows.has(id) && !Number.isNaN(v)) {
      rows.set(id, freeRow(traces));
    }
  }
  const at = t % capacity;
  const count = traces.lastSeen.length;
  for (let row = 0; row < count; row++) {
    traces.valence[row * capacity + at] = Number.NaN;
  }
  for (const [id, row] of rows) {
    const v = readings.get(id) ?? Number.NaN;
    traces.valence[row * capacity + at] = v;
    if (!Number.isNaN(v)) {
      traces.lastSeen[row] = t;
    }
  }
  traces.head = t + 1;
}

/**
 * `id`'s valence at sample `t` (0 the first written), between the samples either side of a fractional `t`; NaN with
 * no reading there, or for a sample the ring no longer holds or hasn't written yet.
 */
export function valenceAt(traces: Traces, id: string, t: number): number {
  const row = traces.rows.get(id);
  if (row === undefined) {
    return Number.NaN;
  }
  const i = Math.floor(t);
  const f = t - i;
  const a = sample(traces, row, i);
  return f === 0 ? a : a + (sample(traces, row, i + 1) - a) * f;
}

function sample(traces: Traces, row: number, t: number): number {
  if (t < 0 || t >= traces.head || t <= traces.head - 1 - traces.capacity) {
    return Number.NaN;
  }
  return traces.valence[row * traces.capacity + (t % traces.capacity)];
}

function freeRow(traces: Traces): number {
  const used = new Set(traces.rows.values());
  const count = traces.lastSeen.length;
  for (let row = 0; row < count; row++) {
    if (!used.has(row)) {
      return row;
    }
  }
  const valence = new Float32Array(count * 2 * traces.capacity).fill(Number.NaN);
  valence.set(traces.valence);
  traces.valence = valence;
  const lastSeen = new Float64Array(count * 2).fill(Number.NEGATIVE_INFINITY);
  lastSeen.set(traces.lastSeen);
  traces.lastSeen = lastSeen;
  return count;
}
