import type { Override } from "./feature.ts";

/** How long too few may be touching before the video pauses, so that a brief lift doesn't stutter it. */
export const GRACE_MS = 1000;

/** How many of the `here` people must be touching: always at least one. */
export function neededTouches(here: number, thresholdPercent: number): number {
  return Math.max(1, Math.ceil((thresholdPercent * here) / 100));
}

/** Whether enough of the `here` people are touching. */
export function isEnough(touching: number, here: number, thresholdPercent: number): boolean {
  return here > 0 && touching >= neededTouches(here, thresholdPercent);
}

/** Whether touch has the video playing, and since when, in ms, too few have been touching, if they are. */
export interface Gate {
  open: boolean;
  shortSince: number | null;
}

export const CLOSED: Gate = { open: false, shortSince: null };

/** The gate at `now`, by whether enough are touching: enough opens it at once, and too few close it after `GRACE_MS`. */
export function stepGate(gate: Gate, enough: boolean, now: number): Gate {
  if (enough) {
    return { open: true, shortSince: null };
  }
  const shortSince = gate.shortSince ?? now;
  return { open: gate.open && now - shortSince < GRACE_MS, shortSince };
}

/** Whether the video is to play: as the override says, or without one, as touch does. */
export function shouldPlay(gate: Gate, override: Override): boolean {
  return override === null ? gate.open : override === "play";
}
