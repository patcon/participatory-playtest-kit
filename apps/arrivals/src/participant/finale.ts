export type Stage = "arriving" | "climb" | "finale" | "activity";

export const CLIMB_MS = 1500;

export const SUSTAIN_MS = 2000;
export const FADE_OUT_S = 7;

/**
 * How long the finale shows before the activity comes in: the hold, and the start of the fade. The
 * rest of the fade rings out under the activity.
 */
export const FINALE_MS = SUSTAIN_MS + 1500;

/** How long the numbers take to fade into the full screen (white, or night): gone a moment before the activity comes in. */
export const NUMBERS_FADE_MS = FINALE_MS - 500;

/** How long the activity takes to fade in over the blank full screen: just enough to soften the cut. */
export const ACTIVITY_FADE_IN_MS = 300;

export interface Playback {
  stage: Stage;
  count: number;
}

export interface Climb {
  from: number;
  to: number;
  startedAt: number;
}

function climbDuration({ from, to }: Climb): number {
  return to > 0 ? (CLIMB_MS * Math.max(to - from, 0)) / to : 0;
}

export function finaleEnd(climb: Climb): number {
  return climb.startedAt + climbDuration(climb) + FINALE_MS;
}

export function climbAt(climb: Climb, now: number): Playback {
  const elapsed = Math.max(now - climb.startedAt, 0);
  const duration = climbDuration(climb);
  if (elapsed < duration) {
    return {
      count: climb.from + Math.floor(((climb.to - climb.from) * elapsed) / duration),
      stage: "climb",
    };
  }
  return { count: climb.to, stage: elapsed < duration + FINALE_MS ? "finale" : "activity" };
}
