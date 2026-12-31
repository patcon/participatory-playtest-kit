import { eased } from "./eased.ts";

const FADE_IN = 1.6;
const FADE_OUT = 1.4;

/** A film that fades in from black, and starts to fade back to it `from` so many seconds in. */
export const fading = (from: number) => ({
  /** How long it all is, with a moment of black at the end. */
  seconds: from + FADE_OUT + 0.2,
  /** How dark it is, from 0 to 1. */
  darkAt: (now: number) => Math.max(1 - eased(0, FADE_IN, now), eased(from, FADE_OUT, now)),
});
