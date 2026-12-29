import { between, gapS } from "./score.ts";
import type { Pace } from "./score.ts";
import type { Voice } from "./voice.ts";

/** The longest a phone waits to first strike as the circle arrives: soon, but not all of them at once. */
const FIRST_S = 0.12;

/**
 * A voice of single sounds, struck at random times while the circle's over the phone, more often nearer
 * its middle. Each rings out in full once struck, so a moving circle leaves a trail. `strike` plays one,
 * and returns how many seconds must pass before the next.
 */
export function struck(pace: Pace, strike: (level: number) => number): Voice {
  let level = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let freeAt = 0;
  const wait = (seconds: number) => {
    timer = setTimeout(() => {
      const busy = strike(level);
      freeAt = performance.now() + (busy + pace.centre / 2) * 1000;
      wait(busy + gapS(pace, level));
    }, seconds * 1000);
  };
  const rest = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  return {
    follow(next) {
      level = next;
      if (level === 0) {
        rest();
      } else if (timer === undefined) {
        // A circle's rim wavering over a phone mustn't strike it each time.
        wait(Math.max(between(0, FIRST_S), (freeAt - performance.now()) / 1000));
      }
    },
    stop: rest,
  };
}
