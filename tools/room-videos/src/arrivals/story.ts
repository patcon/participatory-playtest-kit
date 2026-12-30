import type { Visual } from "../../../../packages/features/arrivals/src/feature.ts";
import {
  ACTIVITY_FADE_IN_MS,
  FINALE_MS,
  NUMBERS_FADE_MS,
  climbAt,
  finaleEnd,
} from "../../../../packages/features/arrivals/src/participant/finale.ts";
import type {
  Climb,
  Playback,
} from "../../../../packages/features/arrivals/src/participant/finale.ts";
import {
  backgroundAt,
  inkOn,
} from "../../../../packages/features/arrivals/src/participant/visualLook.ts";
import type { Rgb } from "../../../../packages/features/arrivals/src/participant/visualLook.ts";
import { arrivalFraction } from "../../../../packages/features/arrivals/src/simulation/arrivalSchedule.ts";
import { ME, PEOPLE, seeded } from "../audience.ts";
import { eased } from "../eased.ts";
import { joining } from "../joining.ts";

/** Everyone in the room has to arrive. */
export const THRESHOLD = PEOPLE.length;

const FADE_IN = 1.6;
const OPENS = 1.8;
/** From the code opening to the first phone joining, and from then to the last. */
const FIRST = 1.5;
const ARRIVING = 15;
/** The viewer's is among the first, so that it's seen up close while there's little else to see. */
const MY_TURN = 2;

const random = seeded(63);

/** Who joins in what order. */
const ORDER = PEOPLE.filter(({ id }) => id !== ME)
  .map(({ id }) => ({ id, by: random() }))
  .toSorted((a, b) => a.by - b.by)
  .map(({ id }) => id)
  .toSpliced(MY_TURN, 0, ME);

/** How far through the arriving each of them joins: a trickle, a crowd, then stragglers, as the app's own sims do. */
const FRACTIONS = PEOPLE.map(() => arrivalFraction.bell(random)).toSorted((a, b) => a - b);
const EARLIEST = Math.min(...FRACTIONS);
const LATEST = Math.max(...FRACTIONS);
const paceOf = (id: string) =>
  FIRST + (ARRIVING * (FRACTIONS[ORDER.indexOf(id)] - EARLIEST)) / (LATEST - EARLIEST);

/** The code goes once the last phone has read it. */
export const JOINING = joining("arrivals", OPENS, OPENS + FIRST + ARRIVING + 0.1, paceOf);

/** When each of them taps "Ready for Demo", having read what the start screen says. */
const TAPPED = new Map(
  PEOPLE.map(({ id }) => [id, JOINING.joinedAt(id) + (id === ME ? 1.1 : 0.7 + random() * 0.6)]),
);
const TAPS = [...TAPPED.values()].toSorted((a, b) => a - b);
export const tappedAt = (id: string) => TAPPED.get(id)!;

/** The last tap fills the room, and the app's finale follows. */
const FULL = TAPS[THRESHOLD - 1];
const CLIMB: Climb = { from: THRESHOLD - 1, to: THRESHOLD, startedAtMs: FULL * 1000 };
const FINALE = (finaleEnd(CLIMB) - FINALE_MS) / 1000;

/** The app's placeholder for an activity follows, for long enough to be read, as the sound rings out under it. */
const ACTIVITY = finaleEnd(CLIMB) / 1000;
const FADES_OUT = ACTIVITY + 3;
const FADE_OUT = 1.4;
export const SECONDS = FADES_OUT + FADE_OUT + 0.2;

const SWAY_SECONDS = 6.4;
const PRESS_SECONDS = 0.16;

/** The stage every screen is at, and the count on it, by the app's own clock for its finale. */
export function playbackAt(now: number): Playback {
  return now < FULL
    ? { stage: "arriving", count: TAPS.filter((at) => at <= now).length }
    : climbAt(CLIMB, now * 1000);
}

/** How full the room is, from 0 to 1. */
export const fillAt = (now: number) => playbackAt(now).count / THRESHOLD;

/** A colour that's changed to at a moment, and how long the change takes, as a CSS transition's does. */
interface Change {
  at: number;
  to: Rgb;
  seconds: number;
}

/** What a colour that makes `changes` shows at `now`. Each starts from wherever the one before has got to. */
function shownAt(changes: ReadonlyArray<Change>, now: number): Rgb {
  const [first, ...rest] = changes;
  let shown = first.to;
  for (const [i, { at, to, seconds }] of rest.entries()) {
    if (at > now) {
      break;
    }
    const until = Math.min(now, rest[i + 1]?.at ?? now);
    const part = eased(at, seconds, until);
    const mix = (channel: 0 | 1 | 2) => shown[channel] + (to[channel] - shown[channel]) * part;
    shown = [mix(0), mix(1), mix(2)];
  }
  return shown;
}

/** The app's two strikes of lightning, as its `lightning` keyframes in `styles.css` have them. */
const LIGHTNING_SECONDS = 1.2;
const STRIKES = [
  [0, 0],
  [0.03, 0.85],
  [0.1, 0.15],
  [0.16, 1],
  [1, 0],
] as const;

function lightningAt(now: number): number {
  const part = (now - FINALE) / LIGHTNING_SECONDS;
  const next = STRIKES.findIndex(([at]) => at > part);
  if (next <= 0) {
    return 0;
  }
  const [[from, before], [to, after]] = [STRIKES[next - 1], STRIKES[next]];
  // Near enough CSS's `ease-out`.
  return before + (after - before) * (1 - (1 - (part - from) / (to - from)) ** 2);
}

/** What every screen past its start shows: the count, on a colour that follows how full the room is. */
export interface Canvas {
  count: number;
  background: Rgb;
  ink: Rgb;
  /** How much of the lightning's white is over it, from 0 to 1. */
  flash: number;
}

/** Works out what `visual` has every screen show at each moment. */
export function canvasOf(visual: Visual): (now: number) => Canvas {
  const full = backgroundAt(visual, 1);
  const filling = [0, ...TAPS.slice(0, -1)].map((at, count) => ({
    at,
    to: backgroundAt(visual, count / THRESHOLD),
  }));
  const backgrounds = [...filling, { at: FINALE, to: full }].map((change) => ({
    ...change,
    seconds: 0.8,
  }));
  const inks = [
    ...filling.map(({ at, to }) => ({ at, to: inkOn(to), seconds: 0.4 })),
    // The number fades into the full screen.
    { at: FINALE, to: full, seconds: NUMBERS_FADE_MS / 1000 },
  ];
  return (now) => ({
    count: playbackAt(now).count,
    background: shownAt(backgrounds, now),
    ink: shownAt(inks, now),
    flash: visual === "sundownLightning" ? lightningAt(now) : 0,
  });
}

/** How dark it is, as the film fades in and out. */
export const darkAt = (now: number) =>
  Math.max(1 - eased(0, FADE_IN, now), eased(FADES_OUT, FADE_OUT, now));

/** Everything but the screens' colours at `now`, in seconds, worked out from that alone. */
export function storyAt(now: number) {
  return {
    code: JOINING.codeAt(now),
    sway: (now / SWAY_SECONDS) % 1,
    /** The viewer's phone comes down a little once it's counted, but its count stays in sight. */
    lowered: 0.6 * eased(tappedAt(ME) + 0.9, 1.6, now),
    dark: darkAt(now),
    /** How much of the activity's card is showing, on every screen. */
    activity: eased(ACTIVITY, ACTIVITY_FADE_IN_MS / 1000, now),
    cameraOf: (id: string) => JOINING.cameraOf(id, now),
    startedOf: (id: string) => now >= tappedAt(id),
    pressedOf: (id: string) => now >= tappedAt(id) - PRESS_SECONDS,
  };
}
