export type Stage = "arriving" | "climb" | "finale" | "activity";

export const CLIMB_MS = 1500;

export const SUSTAIN_MS = 2000;
export const FADE_OUT_S = 7;

const FADING_BEFORE_ACTIVITY_MS = 1500;

export const FINALE_MS = SUSTAIN_MS + FADING_BEFORE_ACTIVITY_MS;

const NUMBERS_GONE_BEFORE_ACTIVITY_MS = 500;

export const NUMBERS_FADE_MS = FINALE_MS - NUMBERS_GONE_BEFORE_ACTIVITY_MS;

export const ACTIVITY_FADE_IN_MS = 300;

export interface Playback {
  stage: Stage;
  count: number;
}

export interface Climb {
  from: number;
  to: number;
  startedAtMs: number;
}

function climbDuration({ from, to }: Climb): number {
  return to > 0 ? (CLIMB_MS * Math.max(to - from, 0)) / to : 0;
}

export function finaleEnd(climb: Climb): number {
  return climb.startedAtMs + climbDuration(climb) + FINALE_MS;
}

export function climbAt(climb: Climb, now: number): Playback {
  const elapsed = Math.max(now - climb.startedAtMs, 0);
  const duration = climbDuration(climb);
  if (elapsed < duration) {
    return {
      count: climb.from + Math.floor(((climb.to - climb.from) * elapsed) / duration),
      stage: "climb",
    };
  }
  return { count: climb.to, stage: elapsed < duration + FINALE_MS ? "finale" : "activity" };
}
