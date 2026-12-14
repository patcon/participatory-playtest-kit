/**
 * What a phone shows: people arriving, then, as the room moves on, the count climbing to full and
 * the finale, then the activity. The climb and finale are the phone's own: the room goes straight
 * from Arriving to the activity, and each phone plays the move between them.
 */
export type Stage = "arriving" | "climb" | "finale" | "activity";

/** How long the count takes to climb all the way from 0 to the threshold; a shorter climb takes its share of it. */
export const CLIMB_MS = 1500;

/** The finale: the full chord held for `SUSTAIN_MS`, then faded over `FADE_OUT_S`. */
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

/** What a phone shows: its stage, and the count on screen. */
export interface Playback {
  stage: Stage;
  count: number;
}

/** A climb under way: from the count the phone last showed, to the threshold, starting at `startedAt` (ms). */
export interface Climb {
  from: number;
  to: number;
  startedAt: number;
}

function climbDuration({ from, to }: Climb): number {
  return to > 0 ? (CLIMB_MS * Math.max(to - from, 0)) / to : 0;
}

/** When the finale ends and the activity comes in, in the same clock as `startedAt`. */
export function finaleEnd(climb: Climb): number {
  return climb.startedAt + climbDuration(climb) + FINALE_MS;
}

/** Where a climb is at `now`: still counting up (and to what), in the finale, or done. */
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
