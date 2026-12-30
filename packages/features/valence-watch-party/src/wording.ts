import { neededTouches } from "./gate.ts";
import type { PlayerReport, PlayerStatus } from "./player/report.ts";

/** Such as "7 of 10 touching, needs 8". */
export function touchingText(touching: number, here: number, thresholdPercent: number): string {
  return `${touching} of ${here} touching, needs ${neededTouches(here, thresholdPercent)}`;
}

const two = (n: number) => String(n).padStart(2, "0");

/** Whole seconds as `m:ss`, or `h:mm:ss` from an hour. */
export function clock(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

export const FAILED = "YouTube won’t play this video here";

const NOTICES: Partial<Record<PlayerStatus, string>> = {
  loading: "Loading",
  failed: FAILED,
  blocked: "The front needs a click to start",
};

/**
 * What the emcee needs told about a front's player with the room's `videoId`, or null when its time
 * and the play button say it all. One still on the video before is loading.
 */
export function playerNotice(report: PlayerReport, videoId: string): string | null {
  return NOTICES[report.videoId === videoId ? report.status : "loading"] ?? null;
}
