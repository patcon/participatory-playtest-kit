/**
 * The least time between two changes, a little over the room's 50 ms stream batch, which keeps only the
 * latest: any closer, and a quick tap, or the gap between two, would never reach the other screens.
 */
export const POKE_GAP_MS = 60;

/**
 * Says when a poke starts and ends, as it's pressed and let go, so a pattern of taps can be recognised.
 * Changes closer than `POKE_GAP_MS` are spread that far apart, in order.
 */
export function pokes(onPoke: (poking: boolean) => void) {
  let poking = false;
  let nextAt = 0;
  const waiting = new Set<ReturnType<typeof setTimeout>>();
  const say = (next: boolean) => {
    if (next !== poking) {
      poking = next;
      onPoke(next);
    }
  };
  const queue = (next: boolean) => {
    const at = Math.max(Date.now(), nextAt);
    nextAt = at + POKE_GAP_MS;
    if (at === Date.now()) {
      say(next);
      return;
    }
    const timer = setTimeout(() => {
      waiting.delete(timer);
      say(next);
    }, at - Date.now());
    waiting.add(timer);
  };
  return {
    press: () => queue(true),
    release: () => queue(false),
    /** Ends it now, such as when its button goes. */
    stop: () => {
      for (const timer of waiting) {
        clearTimeout(timer);
      }
      waiting.clear();
      say(false);
    },
  };
}
