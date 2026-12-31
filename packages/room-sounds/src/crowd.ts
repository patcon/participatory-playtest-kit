/** The least time from one sound to the next, so that each is heard. */
export const NEXT_S = 0.12;
/** The longest a sound waits its turn. One that would wait longer is left out, as it'd be late for what it's for. */
const LONGEST_WAIT_S = 0.4;
const RUSH_S = 1;

export interface Turn {
  at: number;
  /** How loud, from 1 for a sound by itself. */
  gain: number;
}

/**
 * Says when each of `count` that happened at once sounds, from `now` in seconds, and how loudly, given
 * those before: one after another, and in a rush each quieter, so it isn't much louder than one alone.
 */
export function crowd() {
  let turns: ReadonlyArray<number> = [];
  return (count: number, now: number): Array<Turn> => {
    turns = turns.filter((at) => at > now - RUSH_S);
    return Array.from({ length: count }).flatMap(() => {
      const at = Math.max(now, (turns.at(-1) ?? -Infinity) + NEXT_S);
      if (at - now > LONGEST_WAIT_S) {
        return [];
      }
      turns = [...turns, at];
      return [{ at, gain: 1 / Math.sqrt(Math.max(1, turns.length / 2)) }];
    });
  };
}
