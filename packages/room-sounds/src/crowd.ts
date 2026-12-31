/** Nearer than this, two sounds are heard as one, so the second is left out. */
const NEAREST_S = 0.06;
const RUSH_S = 1;

/**
 * Says how loud a sound at `now`, in seconds, is, given those before: 1 by itself, and quieter in a
 * rush, so it isn't much louder than one alone. It's 0 for one almost on top of the last: a sound
 * plays as its event happens or not at all, since a late one doesn't match what's seen.
 */
export function crowd() {
  let recent: ReadonlyArray<number> = [];
  return (now: number): number => {
    recent = recent.filter((at) => at > now - RUSH_S);
    if (now - (recent.at(-1) ?? -Infinity) < NEAREST_S) {
      return 0;
    }
    recent = [...recent, now];
    return 1 / Math.sqrt(Math.max(1, recent.length / 2));
  };
}
