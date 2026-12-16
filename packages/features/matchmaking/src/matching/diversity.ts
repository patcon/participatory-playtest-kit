import { shuffle } from "@workspace/datasets";
import type { Rng } from "@workspace/datasets";
import { place, runs, snake } from "./groups.ts";
import type { Matcher } from "./groups.ts";

export type Aim = "max" | "min";

const ITERATIONS = 100;
const EPSILON = 1e-12;

const dot = (u: ReadonlyArray<number>, v: ReadonlyArray<number>) =>
  u.reduce((sum, x, i) => sum + x * (v[i] ?? 0), 0);

/**
 * Each row's position along the direction the rows spread out most (their first principal
 * component, by power iteration from a random start), or null when they don't spread out at all.
 */
function firstComponent(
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
  return centred.map((row) => dot(row, direction));
}

/**
 * Perspective diversity: everyone with a vector, in order along their first principal component.
 * `min` cuts that order into runs, so alike people group together; `max` deals it in a snake, so
 * each group spans the range. People without a vector fill the places left over, and with no
 * spread at all the order stays random.
 */
export function diversity(aim: Aim): Matcher {
  return (ids, sizes, rng, vectors) => {
    const shuffled = shuffle(ids, rng);
    const known = shuffled.filter((id) => vectors.get(id));
    const unknown = shuffled.filter((id) => !vectors.get(id));
    const scores = firstComponent(
      known.map((id) => vectors.get(id) ?? []),
      rng,
    );
    const ordered = scores
      ? known
          .map((id, i) => ({ id, score: scores[i] ?? 0 }))
          .toSorted((a, b) => a.score - b.score)
          .map(({ id }) => id)
      : known;
    const places = aim === "min" ? runs(sizes) : snake(sizes);
    return place([...ordered, ...unknown], places, sizes.length);
  };
}
