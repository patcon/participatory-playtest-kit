import { shuffled } from "./chairs.ts";
import type { Diagonal, Direction, Seating } from "./seating.ts";

/**
 * Whose codes a sim enters, best first. `cardinal`: in front, behind, left and right, in a random order.
 * `all`: those and the diagonals, in a random order. `front-right`: in front, then right, then the other
 * two in a random order.
 */
export type Strategy = "cardinal" | "all" | "front-right";
export const STRATEGIES: ReadonlyArray<Strategy> = ["front-right", "cardinal", "all"];

const DIAGONALS = ["front-left", "front-right", "behind-left", "behind-right"] as const;

/** How often someone choosing between two people doesn't mind that one has been picked already. */
const REPEATS = 0.25;

function waysOf(strategy: Strategy, random: () => number): Array<Direction | Diagonal> {
  switch (strategy) {
    case "front-right":
      return ["front", "right", ...shuffled(["behind", "left"] as const, random)];
    case "cardinal":
      return shuffled(["front", "behind", "left", "right"], random);
    case "all":
      return shuffled(["front", "behind", "left", "right", ...DIAGONALS], random);
  }
}

export interface PickPlan {
  /** How many neighbours each sim enters: 2.7 is always 2, and a third 70% of the time. */
  neighbours: number;
  strategy: Strategy;
}

/**
 * Whose codes each of `sims` enters, choosing one after another in a random order. Someone with two about
 * as near one way, such as in front, mostly takes one no one else has picked that way yet, and now and
 * then either.
 */
export function picksOf(
  { neighbours, strategy }: PickPlan,
  seating: Seating,
  sims: ReadonlyArray<string>,
  random: () => number,
): ReadonlyMap<string, ReadonlyArray<string>> {
  const picked = new Set<string>();
  const whole = Math.floor(neighbours);
  return new Map(
    shuffled(sims, random).map((sim) => {
      const count = whole + (random() < neighbours - whole ? 1 : 0);
      const picks: Array<string> = [];
      for (const way of waysOf(strategy, random)) {
        if (picks.length === count) {
          break;
        }
        const options = seating.toward(sim, way).filter((pid) => !picks.includes(pid));
        const fresh = options.filter((pid) => !picked.has(`${way} ${pid}`));
        const from = fresh.length > 0 && random() >= REPEATS ? fresh : options;
        if (from.length > 0) {
          const pick = from[Math.floor(random() * from.length)];
          picks.push(pick);
          picked.add(`${way} ${pick}`);
        }
      }
      return [sim, picks];
    }),
  );
}
