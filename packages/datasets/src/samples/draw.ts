import { seededRng } from "../rng.ts";
import type { Rng } from "../rng.ts";

/** A 32-bit hash of `text` (FNV-1a). */
function hashOf(text: string): number {
  let hash = 0x81_1c_9d_c5;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01_00_01_93);
  }
  return hash >>> 0;
}

/**
 * One row per id, each drawn from its own `Rng` seeded by the id and `seed`, so a person gets the
 * same row however many others there are and whoever they are.
 */
export function rowsOf<R>(
  ids: ReadonlyArray<string>,
  seed: number,
  draw: (rng: Rng) => R,
): Array<R> {
  return ids.map((id) => draw(seededRng(hashOf(id) ^ Math.imul(seed, 0x9e_37_79_b1))));
}

/** A draw from the standard normal distribution (Box–Muller). */
export function gaussian(rng: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

/** An index into `weights`, each picked in proportion to its weight. */
export function weighted(rng: Rng, weights: ReadonlyArray<number>): number {
  let left = rng() * weights.reduce((a, b) => a + b, 0);
  const index = weights.findIndex((weight) => (left -= weight) < 0);
  return index === -1 ? weights.length - 1 : index;
}
