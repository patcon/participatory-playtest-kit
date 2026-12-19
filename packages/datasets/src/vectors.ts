import { z } from "zod";
import { rowsFor } from "./dataset.ts";
import type { Column, Dataset } from "./dataset.ts";
import type { Rng } from "./rng.ts";

/** One column of one input, by the input's id and the column's name. */
export interface ColumnRef {
  dataset: string;
  column: string;
}

/** A `ColumnRef` from outside, such as an emcee's action; whether the room has it is the reader's to check. */
export const ColumnRefSchema = z.object({
  dataset: z.string(),
  column: z.string(),
}) satisfies z.ZodType<ColumnRef>;

type Rows = Array<Array<number> | null>;

const KM_PER_DEGREE = 111.32;

/** [latitude, longitude] pairs as km north and east, scaling longitude by the cosine of the mean latitude. */
function projected(values: Rows): Rows {
  const lats = values.flatMap((v) => (v ? [v[0] ?? 0] : []));
  const meanLat = lats.reduce((a, b) => a + b, 0) / Math.max(1, lats.length);
  const east = KM_PER_DEGREE * Math.cos((meanLat * Math.PI) / 180);
  return values.map((v) => v && [(v[0] ?? 0) * KM_PER_DEGREE, (v[1] ?? 0) * east]);
}

/** Each person's raw numbers for `column`: one-hot for an unordered label, the rank for an ordered one. */
function encoded(column: Column): Rows {
  switch (column.kind) {
    case "label":
      return column.codes.map((code) => {
        if (code === -1) {
          return null;
        }
        return column.ordered ? [code] : column.levels.map((_, level) => (level === code ? 1 : 0));
      });
    case "number":
      return column.values.map((v) => (v === null ? null : [v]));
    case "vector":
      return column.geo ? projected(column.values) : column.values;
  }
}

/**
 * `rows` centred, then scaled as a whole to a total variance of 1, with one scale for every dimension
 * so a vector keeps its shape. A single number this way is its z-score.
 */
function standardized(rows: Rows): Rows {
  const present = rows.filter((v) => v !== null);
  const dims = present[0]?.length ?? 0;
  const mean = Array.from(
    { length: dims },
    (_, d) => present.reduce((sum, v) => sum + (v[d] ?? 0), 0) / present.length,
  );
  const centred = rows.map((v) => v && v.map((x, d) => x - (mean[d] ?? 0)));
  const variance =
    centred.reduce((sum, v) => sum + (v ? v.reduce((s, x) => s + x * x, 0) : 0), 0) /
    Math.max(1, present.length);
  const scale = variance > 0 ? 1 / Math.sqrt(variance) : 0;
  return centred.map((v) => v && v.map((x) => x * scale));
}

/**
 * Each of `ids` as one vector over the `picks` columns: each column encoded, centred and scaled to
 * the same total variance, so no pick outweighs another, then joined end to end. Someone missing any
 * picked value gets null. A pick naming an input or column that isn't there is left out.
 */
export function vectorsFor(
  datasets: ReadonlyArray<{ id: string; dataset: Dataset }>,
  picks: ReadonlyArray<ColumnRef>,
  ids: ReadonlyArray<string>,
): Map<string, Array<number> | null> {
  const byId = new Map(datasets.map(({ id, dataset }) => [id, dataset]));
  const parts = picks.flatMap(({ dataset, column }) => {
    const source = byId.get(dataset);
    const picked: Column | undefined = source && rowsFor(source, ids).columns[column];
    return picked ? [standardized(encoded(picked))] : [];
  });
  return new Map(
    ids.map((id, i) => {
      const values = parts.map((rows) => rows[i] ?? null);
      return [id, values.every((v) => v !== null) ? values.flat() : null];
    }),
  );
}

const ITERATIONS = 100;
const EPSILON = 1e-12;

const dot = (u: ReadonlyArray<number>, v: ReadonlyArray<number>) =>
  u.reduce((sum, x, i) => sum + x * (v[i] ?? 0), 0);

/**
 * Each row's position along the direction the rows spread out most (their first principal
 * component, by power iteration from a random start), or null when they don't spread out at all.
 * The direction points the way of its largest part, so which end is high doesn't hang on the start.
 */
export function firstComponent(
  rows: ReadonlyArray<ReadonlyArray<number>>,
  rng: Rng,
): Array<number> | null {
  const dims = rows[0]?.length ?? 0;
  const mean = Array.from(
    { length: dims },
    (_, d) => rows.reduce((sum, row) => sum + (row[d] ?? 0), 0) / rows.length,
  );
  const centred = rows.map((row) => row.map((x, d) => x - (mean[d] ?? 0)));
  if (centred.reduce((sum, row) => sum + dot(row, row), 0) < EPSILON) {
    return null;
  }
  let direction = Array.from({ length: dims }, () => rng() - 0.5);
  for (let i = 0; i < ITERATIONS; i += 1) {
    const next = Array.from({ length: dims }, () => 0);
    for (const row of centred) {
      const along = dot(row, direction);
      row.forEach((x, d) => (next[d] = (next[d] ?? 0) + x * along));
    }
    const norm = Math.sqrt(dot(next, next));
    if (norm < EPSILON) {
      return null;
    }
    direction = next.map((x) => x / norm);
  }
  const largest = direction.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
  return centred.map((row) => Math.sign(largest || 1) * dot(row, direction));
}
