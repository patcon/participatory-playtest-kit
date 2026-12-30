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

const STATUS: Record<PlayerStatus, string> = {
  loading: "Loading",
  failed: FAILED,
  cued: "Ready",
  blocked: "The front needs a click to start",
  playing: "Playing",
  paused: "Paused",
  buffering: "Buffering",
  ended: "Ended",
};

/** What a front's player is doing with the room's `videoId`, for the emcee. One still on the video before is loading. */
export function playerText(report: PlayerReport, videoId: string): string {
  if (report.videoId !== videoId) {
    return STATUS.loading;
  }
  const status = STATUS[report.status];
  return "seconds" in report
    ? `${status} · ${clock(report.seconds)} / ${clock(report.duration)}`
    : status;
}
