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
import { ME, PEOPLE, seeded } from "../audience.ts";
import { eased } from "../eased.ts";
import { joining } from "../joining.ts";
import { CLIP, OPENING } from "./footage.ts";

/** The app's own to start: how many of the people here must touch, in percent. Of 30, it's 24. */
export const THRESHOLD_PERCENT = 80;
const NEEDED = 24;

const FADE_IN = 1.6;
/** The video plays from the start, by the emcee, while everyone joins by the code. */
const EVERYONE_IN = 6.2;
export const JOINING = joining("valence-watch-party", 1.8, EVERYONE_IN);
/** The emcee has touch decide, which pauses it, and skips to the clip. */
const HANDED_OVER = EVERYONE_IN + 0.7;
const SKIPS = HANDED_OVER + 0.5;
const SKIP_SECONDS = 2.6;
/** The first thumbs come down as it skips, and enough are down a while after. */
const FIRST_THUMB = SKIPS + 1.4;
const ENOUGH = SKIPS + SKIP_SECONDS + 2.2;

/** How far into the clip it pauses, for too few thumbs: just before "dream". They're short the app's second before. */
const PAUSES_AT = 15.2;
const SHORT = ENOUGH + PAUSES_AT - GRACE_MS / 1000;
const PAUSED_SECONDS = 1.3;
const ENOUGH_AGAIN = SHORT + GRACE_MS / 1000 + PAUSED_SECONDS;

/** How far into the clip the canvas goes from the front, and comes back. */
const CANVAS_GOES = ENOUGH_AGAIN + 19.4 - PAUSES_AT;
const CANVAS_BACK = CANVAS_GOES + 4.6;
/** As long as the app's takes. */
const CANVAS_SECONDS = 0.5;

const CLIP_ENDS = ENOUGH_AGAIN + (CLIP.to - CLIP.from) - PAUSES_AT;
const FADE_OUT = 1.4;
export const SECONDS = CLIP_ENDS + FADE_OUT + 0.2;

const TICKS_PER_SECOND = 60;
const TICKS = Math.ceil(SECONDS * TICKS_PER_SECOND) + 1;
const SWAY_SECONDS = 6.4;

/** A thumb down on a phone, from one time until another. */
interface Press {
  from: number;
  to: number;
}

const random = seeded(58);
const between = (least: number, most: number) => least + random() * (most - least);

/** Everyone but the viewer, in the order their thumbs come down. */
const OTHERS = PEOPLE.map(({ id }) => ({ id, order: random() }))
  .filter(({ id }) => id !== ME)
  .toSorted((a, b) => a.order - b.order)
  .map(({ id }) => id);

/** The order thumbs come down in, with the viewer's among the last that are needed. */
const ORDER = [...OTHERS.slice(0, NEEDED - 4), ME, ...OTHERS.slice(NEEDED - 4)];
/** These never touch. */
const NEVER = 2;

/**
 * Whose thumbs lift, and when. The viewer's is the one that leaves too few, and coming back, the one
 * that makes enough again. All but `NEVER` were down, so 5 lifting leaves too few.
 */
const LIFTS = new Map<string, Press>([
  [ORDER[3], { from: SHORT - 0.75, to: ENOUGH_AGAIN - 0.45 }],
  [ORDER[9], { from: SHORT - 0.5, to: ENOUGH_AGAIN + 0.3 }],
  [ORDER[14], { from: SHORT - 0.35, to: ENOUGH_AGAIN + 0.55 }],
  [ORDER[18], { from: SHORT - 0.15, to: ENOUGH_AGAIN + 0.9 }],
  [ME, { from: SHORT, to: ENOUGH_AGAIN }],
]);

const PRESSES = new Map<string, ReadonlyArray<Press>>(
  ORDER.map((id, order): [string, ReadonlyArray<Press>] => {
    if (order >= ORDER.length - NEVER) {
      return [id, []];
    }
    const from =
      order < NEEDED
        ? FIRST_THUMB + (ENOUGH - FIRST_THUMB) * (order / (NEEDED - 1)) ** 0.8
        : ENOUGH + 0.5 + (order - NEEDED) * 0.7;
    const lift = LIFTS.get(id);
    return lift
      ? [
          id,
          [
            { from, to: lift.from },
            { from: lift.to, to: Infinity },
          ],
        ]
      : [id, [{ from, to: Infinity }]];
  }),
);

/** Which press of theirs is on at `now`. */
const pressAt = (id: string, now: number) =>
  PRESSES.get(id)!.findIndex(({ from, to }) => now >= from && now < to);

const touchingAt = (now: number) => PEOPLE.filter(({ id }) => pressAt(id, now) >= 0).length;
const hereAt = (now: number) => JOINING.joinedBy(now).length;

export interface Point {
  x: number;
  y: number;
}

/** Where on the canvas people hold: near agree, near disagree, near pass, or somewhere between. */
const HOLDS: ReadonlyArray<Point> = [
  { x: 0.7, y: 0.26 },
  { x: 0.66, y: 0.34 },
  { x: 0.28, y: 0.74 },
  { x: 0.72, y: 0.74 },
  { x: 0.52, y: 0.5 },
];

const HOLD_SECONDS = 4.5;
const MOVE_SECONDS = 1.6;

/** Each person's thumb: where it holds, one after another, and how it's never quite still. */
const THUMBS = new Map(
  PEOPLE.map(({ id }) => {
    const holds = Array.from({ length: Math.ceil(SECONDS / HOLD_SECONDS) + 2 }, () => {
      const { x, y } = HOLDS[Math.floor(random() * HOLDS.length)];
      return { x: x + between(-0.15, 0.15), y: y + between(-0.13, 0.13) };
    });
    return [
      id,
      { holds, early: between(0, HOLD_SECONDS), phase: between(0, 6), pace: between(0.7, 1.3) },
    ];
  }),
);

/** Where someone's thumb is, or would be if it were down. */
function thumbOf(id: string, now: number): Point {
  const { holds, early, phase, pace } = THUMBS.get(id)!;
  const at = (now + early) / HOLD_SECONDS;
  const [a, b] = holds.slice(Math.floor(at));
  const moved = eased(HOLD_SECONDS - MOVE_SECONDS, MOVE_SECONDS, (at % 1) * HOLD_SECONDS);
  return {
    x: a.x + (b.x - a.x) * moved + 0.022 * Math.sin(now * 1.7 * pace + phase),
    y: a.y + (b.y - a.y) * moved + 0.018 * Math.cos(now * 1.3 * pace + phase * 2),
  };
}

/** A thumb that's down: where, the valence its phone sends for it, and the one its tint has got to. */
export interface Finger {
  at: Point;
  valence: number | null;
  drawn: number;
}

/** Someone's finger at each tick, read and followed as the app does, or null while it's up. */
function runFinger(id: string): ReadonlyArray<Finger | null> {
  const report = createReporter();
  let valence: number | null = null;
  let drawn: number | null = null;
  return Array.from({ length: TICKS }, (_, tick) => {
    const now = tick / TICKS_PER_SECOND;
    const at = pressAt(id, now) >= 0 ? thumbOf(id, now) : null;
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
    const skipping = now >= SKIPS && now < SKIPS + SKIP_SECONDS;
    const shown = skipping ? at + (CLIP.from - at) * eased(SKIPS, SKIP_SECONDS, now) : at;
    if (playing) {
      at += 1 / TICKS_PER_SECOND;
    } else if (now >= SKIPS + SKIP_SECONDS && at < CLIP.from) {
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
