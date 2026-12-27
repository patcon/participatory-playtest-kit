/** The most often a phone sends: as often as the room passes samples on, so none are sent for nothing. */
export const SEND_MS = 50;

/**
 * Runs what it's given at once, then at most every `ms`: of those that come sooner, only the last,
 * as soon as it may, so where a finger stops, or that it lifted, always goes out.
 */
export function createPacer(ms: number): (run: () => void) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: (() => void) | undefined;
  const pace = (run: () => void) => {
    if (timer !== undefined) {
      waiting = run;
      return;
    }
    run();
    timer = setTimeout(() => {
      const next = waiting;
      timer = undefined;
      waiting = undefined;
      if (next) {
        pace(next);
      }
    }, ms);
  };
  return pace;
}
