import type { ColumnRef, Rng } from "@workspace/datasets";
import { diversity } from "./diversity.ts";
import type { Aim } from "./diversity.ts";
import type { Matcher, Vectors } from "./groups.ts";
import { random } from "./random.ts";
import { groupSizes } from "./split.ts";

export type { Aim } from "./diversity.ts";
export type { Vectors } from "./groups.ts";

/** How people are put together: at random, or by how alike they are on the `fields` the emcee picked. */
export type Algorithm = { by: "random" } | { by: "diversity"; aim: Aim; fields: Array<ColumnRef> };

/**
 * How people per group handles people who don't divide evenly: `smart` aims for the average closest
 * to it, `min` makes groups of at least it, `max` groups of at most it. See `groupSizes`.
 */
export const FITS = ["smart", "min", "max"] as const;
export type Fit = (typeof FITS)[number];

/** How to split people up: into groups of about `groupSize` people, or into `groupCount` groups. */
export type Grouping =
  | { by: "groupSize"; groupSize: number; fit: Fit }
  | { by: "groupCount"; groupCount: number };

type By = Algorithm["by"];

/** For each `by`, the matcher for an algorithm with it. */
type Registry = { [K in By]: (algorithm: Extract<Algorithm, { by: K }>) => Matcher };

/** Each algorithm by its `by`. Adding one is a file that exports a `Matcher`, plus a line here. */
const ALGORITHMS: Registry = {
  diversity: ({ aim }) => diversity(aim),
  random: () => random,
};

function matcherOf<K extends By>(algorithm: Extract<Algorithm, { by: K }>): Matcher {
  const make: (algorithm: Extract<Algorithm, { by: K }>) => Matcher = ALGORITHMS[algorithm.by];
  return make(algorithm);
}

/**
 * Splits `ids` into groups of exactly the sizes `groupSizes` gives, so a round's groups are the ones
 * the emcee's bar showed. Only called once `startBlocker` allows the start. `vectors` are what a
 * diversity algorithm reads; random ignores them.
 */
export function match(
  ids: ReadonlyArray<string>,
  { algorithm, grouping }: { algorithm: Algorithm; grouping: Grouping },
  rng: Rng,
  vectors: Vectors = new Map(),
): Array<Array<string>> {
  return matcherOf(algorithm)(ids, groupSizes(ids.length, grouping), rng, vectors);
}
