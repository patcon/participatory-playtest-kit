import {
  CLOSED,
  GRACE_MS,
  isEnough,
  shouldPlay,
  stepGate,
} from "../../../../packages/features/valence-watch-party/src/gate.ts";
import { createReporter } from "../../../../packages/features/valence-canvas/src/report.ts";
import { followStep } from "../../../../packages/features/valence/src/remote/lib/follow.ts";
import { LEVELS } from "../../../../packages/features/valence-watch-party/src/feature.ts";
import { ME, PEOPLE } from "../audience.ts";
import { eased } from "../eased.ts";
import { joining } from "../joining.ts";
import type { Press } from "../restless.ts";
import type { Point } from "../thumb-arc.ts";
import { CLIP, OPENING } from "./footage.ts";
import { ORDER, isDown, placeOf, scriptsFor } from "./thumbs.ts";

/** The app's own to start: how many of the people here must touch, in percent. Of 30, it's 24. */
export const THRESHOLD_PERCENT = 80;

const FADE_IN = 1.6;
/** The video plays from the start, by the emcee, while everyone joins by the code. */
const EVERYONE_IN = 6.2;
export const JOINING = joining("valence-watch-party", 1.8, EVERYONE_IN);
/** The emcee has touch decide, which pauses it, once "struggle having conversations about" is said, and skips to the clip. */
const HANDED_OVER = EVERYONE_IN + 1.1;
const SKIPS = HANDED_OVER + 0.5;
const SKIP_SECONDS = 3.4;
const SKIPPED = SKIPS + SKIP_SECONDS;
/** Thumbs settle as the skip ends, and enough are down soon after. */
const ENOUGH = SKIPPED + 1.2;

/** How far into the clip it pauses, for too few thumbs: halfway through "really", a little before "dream", so that it's heard to stop. They're short the app's second before. */
const PAUSES_AT = 14.25;
const SHORT = ENOUGH + PAUSES_AT - GRACE_MS / 1000;
const PAUSED_SECONDS = 1.3;
const ENOUGH_AGAIN = SHORT + GRACE_MS / 1000 + PAUSED_SECONDS;

/** When the film plays a moment of the clip, by its time in the video. */
const whenPlays = (at: number) => {
  const into = at - CLIP.from;
  return into < PAUSES_AT ? ENOUGH + into : ENOUGH_AGAIN + into - PAUSES_AT;
};

/** The canvas goes from the front while the first of them talks, and is back before the second does. */
const CANVAS_GOES = whenPlays(20 * 60 + 52.2);
const CANVAS_BACK = whenPlays(20 * 60 + 56.6);
/** As long as the app's takes. */
const CANVAS_SECONDS = 0.5;

/** It plays past the clip's end, for what the last "dream" does to be seen, and until she takes a breath. */
const CLIP_ENDS = whenPlays(CLIP.to + 3.2);
const FADE_OUT = 1.4;
export const SECONDS = CLIP_ENDS + FADE_OUT + 0.2;

const TICKS_PER_SECOND = 60;
const TICKS = Math.ceil(SECONDS * TICKS_PER_SECOND) + 1;
const SWAY_SECONDS = 6.4;

/**
 * Whose thumbs lift, and when. The viewer's is the one that leaves too few, and coming back, the one
 * that makes enough again. 28 were down, so 5 lifting leaves too few.
 */
const LIFTS = new Map<string, Press>([
  [ORDER[3], { from: SHORT - 0.75, to: ENOUGH_AGAIN + 0.15 }],
  [ORDER[9], { from: SHORT - 0.5, to: ENOUGH_AGAIN + 0.3 }],
  [ORDER[14], { from: SHORT - 0.35, to: ENOUGH_AGAIN + 0.55 }],
  [ORDER[18], { from: SHORT - 0.15, to: ENOUGH_AGAIN + 0.9 }],
  [ME, { from: SHORT, to: ENOUGH_AGAIN }],
]);

const SCRIPTS = scriptsFor({
  joinedAt: JOINING.joinedAt,
  skips: SKIPS,
  skipped: SKIPPED,
  enough: ENOUGH,
  whenPlays,
  lifts: LIFTS,
});

const touchingAt = (now: number) => PEOPLE.filter(({ id }) => isDown(SCRIPTS.get(id)!, now)).length;
const hereAt = (now: number) => JOINING.joinedBy(now).length;

/** A thumb that's down: where, the valence its phone sends for it, and the one its tint has got to. */
export interface Finger {
  at: Point;
  valence: number | null;
  drawn: number;
}

/** Someone's finger at each tick, read and followed as the app does, or null while it's up. */
function runFinger(id: string): ReadonlyArray<Finger | null> {
  const script = SCRIPTS.get(id)!;
  const report = createReporter();
  let valence: number | null = null;
  let drawn: number | null = null;
  return Array.from({ length: TICKS }, (_, tick) => {
    const now = tick / TICKS_PER_SECOND;
    const at = isDown(script, now) ? placeOf(script, now) : null;
    const { valence: sent } = report(at, LEVELS);
    valence = sent === undefined ? valence : sent;
    // A thumb that comes down starts at its own colour, and glides from there.
    drawn =
      valence === null || drawn === null
        ? valence
        : followStep(drawn, valence, 1000 / TICKS_PER_SECOND);
    return at && drawn !== null ? { at, valence, drawn } : null;
  });
}

const FINGERS = new Map(PEOPLE.map(({ id }) => [id, runFinger(id)]));
const tickAt = (now: number) => Math.min(TICKS - 1, Math.round(now * TICKS_PER_SECOND));

interface Playback {
  /** How far into the video it is, in seconds. */
  at: number;
  playing: boolean;
}

/** What the front plays at each tick, by the app's own rule for whether enough are touching. */
function runPlayback(): ReadonlyArray<Playback> {
  let gate = CLOSED;
  let at = OPENING;
  return Array.from({ length: TICKS }, (_, tick) => {
    const now = tick / TICKS_PER_SECOND;
    gate = stepGate(gate, isEnough(touchingAt(now), hereAt(now), THRESHOLD_PERCENT), now * 1000);
    const playing = shouldPlay(gate, now < HANDED_OVER ? "play" : null);
    const skipping = now >= SKIPS && now < SKIPPED;
    const shown = skipping ? at + (CLIP.from - at) * eased(SKIPS, SKIP_SECONDS, now) : at;
    if (playing) {
      at += 1 / TICKS_PER_SECOND;
    } else if (now >= SKIPPED && at < CLIP.from) {
      at = CLIP.from;
    }
    return { at: shown, playing };
  });
}

const playback = runPlayback();
/** A stretch of the video playing: from `at` in it, starting `when` in the film. */
export interface Stretch {
  when: number;
  at: number;
  seconds: number;
}

/** Every stretch it plays, for its sound. */
export const STRETCHES: ReadonlyArray<Stretch> = playback.flatMap(({ at, playing }, tick) => {
  if (!playing || playback[tick - 1]?.playing) {
    return [];
  }
  const stops = playback.findIndex((later, i) => i > tick && !later.playing);
  const ticks = (stops === -1 ? playback.length : stops) - tick;
  return [{ when: tick / TICKS_PER_SECOND, at, seconds: ticks / TICKS_PER_SECOND }];
});

/** How dark it is, as the film fades in and out. */
export const darkAt = (now: number) =>
  Math.max(1 - eased(0, FADE_IN, now), eased(CLIP_ENDS, FADE_OUT, now));

const METER_SECONDS = 0.3;
const METER_SAMPLES = 8;

/** How many are touching, gliding there as the front's bar does. */
function glidingTouches(now: number): number {
  const recent = Array.from({ length: METER_SAMPLES }, (_, i) =>
    touchingAt(now - (METER_SECONDS * i) / (METER_SAMPLES - 1)),
  );
  return recent.reduce((sum, touching) => sum + touching, 0) / METER_SAMPLES;
}

/** The app's `ease-out`, near enough. */
const easedOut = (from: number, seconds: number, now: number) =>
  1 - (1 - Math.max(0, Math.min(1, (now - from) / seconds))) ** 2.4;

/** Everything on screen at `now`, in seconds, worked out from that alone. */
export function storyAt(now: number) {
  const here = hereAt(now);
  const tick = tickAt(now);
  return {
    ...playback[tick],
    here,
    touching: glidingTouches(now),
    enough: isEnough(touchingAt(now), here, THRESHOLD_PERCENT),
    /** Everyone's finger that's down, by whose it is. */
    touches: new Map(
      [...FINGERS].flatMap(([id, ticks]) => {
        const finger = ticks[tick];
        return finger ? [[id, finger.at] as const] : [];
      }),
    ),
    /** How much of the canvas is on the front, from 0 to 1. */
    canvas:
      1 - easedOut(CANVAS_GOES, CANVAS_SECONDS, now) + easedOut(CANVAS_BACK, CANVAS_SECONDS, now),
    code: JOINING.codeAt(now),
    sway: (now / SWAY_SECONDS) % 1,
    /** The viewer's phone comes down a little once their thumb's on it, but stays in sight. */
    lowered: 0.45 * eased(ENOUGH, 1.6, now),
    dark: darkAt(now),
    cameraOf: (id: string) => JOINING.cameraOf(id, now),
    fingerOf: (id: string) => FINGERS.get(id)![tick],
  };
}
export type Moment = ReturnType<typeof storyAt>;
