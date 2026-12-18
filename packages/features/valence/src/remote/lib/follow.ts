/** How long the drawn value takes to close all but 1/e of its gap to the reading. */
export const FOLLOW_MS = 60;

/** The longest step one frame takes, so a stalled tab catches up over a few frames rather than in one. */
const MAX_STEP_MS = 64;

/**
 * Where a drawn value `x` following `target` is `dtMs` later: it closes the same share of the gap
 * each millisecond, so two short frames land where one long one does.
 */
export function followStep(x: number, target: number, dtMs: number): number {
  const dt = Math.max(0, Math.min(dtMs, MAX_STEP_MS));
  return x + (target - x) * (1 - Math.exp(-dt / FOLLOW_MS));
}
