import { firstComponent, shuffle } from "@workspace/datasets";
import { place, runs, snake } from "./groups.ts";
import type { Matcher, Vectors } from "./groups.ts";

export type Aim = "max" | "min";

const EPSILON = 1e-12;

const dot = (u: ReadonlyArray<number>, v: ReadonlyArray<number>) =>
  u.reduce((sum, x, i) => sum + x * (v[i] ?? 0), 0);

/** The most passes `improved` makes over every pair. Each pass is O(n²), and n is at most 50. */
const MAX_PASSES = 20;

/**
 * `groups` after swapping pairs of people with vectors between groups while any swap moves W, the
 * within-group sum of squared distances to each group's centroid, the way `aim` wants: up for `max`,
 * down for `min`. Pairs are tried in a fixed order, so the same start gives the same result. People
 * without a vector stay where they are, and count towards no centroid.
 */
function improved(
  groups: ReadonlyArray<ReadonlyArray<string>>,
  vectors: Vectors,
  aim: Aim,
): Array<Array<string>> {
  const people = groups.flatMap((group, g) =>
    group.map((id) => ({ id, g, v: vectors.get(id) ?? null })),
  );
  const known = people.filter((p): p is { id: string; g: number; v: ReadonlyArray<number> } =>
    Boolean(p.v),
  );
  const dims = known[0]?.v.length ?? 0;
  const sums = groups.map(() => Array.from({ length: dims }, () => 0));
  const counts = groups.map(() => 0);
  for (const { g, v } of known) {
    v.forEach((x, d) => (sums[g][d] += x));
    counts[g] += 1;
  }
  // W is everyone's |x|², which no swap changes, less each group's |sum|² / count.
  const pull = (g: number, sum: ReadonlyArray<number>) => dot(sum, sum) / counts[g];
  const sign = aim === "max" ? 1 : -1;
  for (let pass = 0, swapped = true; swapped && pass < MAX_PASSES; pass += 1) {
    swapped = false;
    for (const [i, a] of known.entries()) {
      for (const b of known.slice(i + 1)) {
        if (a.g === b.g) {
          continue;
        }
        const nextA = sums[a.g].map((s, d) => s - a.v[d] + b.v[d]);
        const nextB = sums[b.g].map((s, d) => s - b.v[d] + a.v[d]);
        const gain =
          pull(a.g, sums[a.g]) + pull(b.g, sums[b.g]) - pull(a.g, nextA) - pull(b.g, nextB);
        if (sign * gain > EPSILON) {
          sums[a.g] = nextA;
          sums[b.g] = nextB;
          [a.g, b.g] = [b.g, a.g];
          swapped = true;
        }
      }
    }
  }
  return groups.map((_, g) => people.flatMap((p) => (p.g === g ? [p.id] : [])));
}

/**
 * Perspective diversity: everyone with a vector, in order along their first principal component.
 * `min` cuts that order into runs, so alike people group together; `max` deals it in a snake, so
 * each group spans the range. Swaps between groups then improve on that start (see `improved`),
 * which a single axis can't capture, such as a label with three levels. People without a vector
 * fill the places left over, and with no spread at all the order stays random.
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
    return improved(place([...ordered, ...unknown], places, sizes.length), vectors, aim);
  };
}
