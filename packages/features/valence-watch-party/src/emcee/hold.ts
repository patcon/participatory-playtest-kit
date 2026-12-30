/** How long a jump button is held before it starts to repeat. */
export const HOLD_MS = 400;

/** How often it jumps from then on. */
export const REPEAT_MS = 250;

/** How far each jump goes, in seconds, by how long the button has been held: further the longer. */
export function holdStep(heldMs: number): number {
  if (heldMs < 2000) {
    return 10;
  }
  return heldMs < 4000 ? 30 : 60;
}
