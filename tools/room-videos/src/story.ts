import type { Link } from "@workspace/seat-map/feature";
import { inPerspective } from "@workspace/seat-map/perspective";
import type { Pointer } from "@workspace/seat-map/scrub";
import { DEFAULT_SCRUB, levelAt } from "@workspace/seat-map/scrub";
import { forceLayout } from "@workspace/ui/lib/force-layout";
import { ME, PEOPLE, PLACES, codeOf, seeded } from "./audience.ts";
import { STAGE } from "./stage.ts";
import { SWEEP_SECONDS, thumbAt } from "./thumb.ts";

/**
 * When, in seconds, the emcee opens the QR code, puts it away as everyone's in, spreads the map out, goes on to
 * scrubbing, and starts and stops sweeping.
 */
const CODE_OPENS = 0.4;
const MAPPING = 4.8;
const SPREAD = MAPPING + 7.4;
const SCRUBBING = SPREAD + 2.4;
const SWEEP = SCRUBBING + 0.6;
/** The sweep runs a little past its start, so a loop can be cut from it. */
export const LOOP_FROM = SWEEP + 0.3;
const LIFTED = LOOP_FROM + SWEEP_SECONDS;
/** Long enough for the last sounds to ring out in the dark. */
export const SECONDS = LIFTED + 2.8;

/** The parts to cut from the whole, in order. Scrubbing loops. */
export const PARTS = [
  { name: "1-joining", from: 0, to: MAPPING + 0.6 },
  { name: "2-mapping", from: MAPPING, to: SPREAD },
  { name: "3-spreading-out", from: SPREAD - 0.5, to: SCRUBBING },
  { name: "4-scrubbing", from: LOOP_FROM, to: LIFTED },
];

const TICKS_PER_SECOND = 60;
const DIGIT_SECONDS = 0.22;
const FEEDBACK_SECONDS = 1.8;
/** How long the code takes to slide to the middle of a phone's camera, and to be read once there. */
const SLIDE_SECONDS = 0.75;
const READ_SECONDS = 0.45;
const OPEN_SECONDS = 0.25;

interface Entry {
  by: string;
  code: string;
  link: Link;
  /** When its last digit goes in. */
  at: number;
}

const arrivals = seeded(41);

/** When each phone has read the code and joined, and the way the code slid into its camera, as an angle. */
const JOINS = new Map(
  PEOPLE.map(({ id }) => [
    id,
    { at: id === ME ? 2.5 : 1.9 + arrivals() * 2.4, from: arrivals() * 2 * Math.PI },
  ]),
);

const joinedBy = (now: number) => PEOPLE.filter(({ id }) => JOINS.get(id)!.at <= now);

const random = seeded(77);

/** Everyone enters the code of the person in front of them, then of the one beside them, each at their own pace. */
const ENTRIES: Array<Entry> = PEOPLE.flatMap(({ id, picks }) => {
  const first = MAPPING - 0.6 + (id === ME ? 2.4 : 1.4 + random() * 2.4);
  const second = id === ME ? first + 2.5 : first + 1.4 + random() * 1.8;
  return picks.map((pick, i) => ({
    by: id,
    code: codeOf.get(pick)!,
    link: [pick, id] as const,
    at: i === 0 ? first : second,
  }));
}).toSorted((a, b) => a.at - b.at);

/** When each link is made. */
export const LINKED_AT = ENTRIES.map(({ at }) => at);

export interface Dot {
  x: number;
  y: number;
  scale: number;
}

const madeBy = (now: number) =>
  ENTRIES.flatMap(({ link, at }) => (at <= now ? [{ link, age: now - at }] : []));

/** Where the app's layout has everyone at each tick, from the first joining to the map being spread out. */
function runLayout(): Array<ReadonlyMap<string, Dot>> {
  const layout = forceLayout(STAGE);
  const edges = seeded(9);
  layout.update([], [], "place", edges);
  let joined = 0;
  let made = 0;
  let spread = false;
  return Array.from({ length: Math.ceil(SECONDS * TICKS_PER_SECOND) + 1 }, (_, tick) => {
    const now = tick / TICKS_PER_SECOND;
    const links = madeBy(now).map(({ link }) => link);
    const people = joinedBy(now);
    if (people.length > joined || links.length > made || (!spread && now >= SPREAD)) {
      joined = people.length;
      made = links.length;
      spread = now >= SPREAD;
      layout.update(people, links, "fly", edges, spread ? inPerspective(PLACES) : undefined);
    }
    if (layout.simulation.alpha() >= layout.simulation.alphaMin()) {
      layout.tick();
    }
    return new Map(
      layout.simulation.nodes().map(({ id, x = 0, y = 0, scale }) => [id, { x, y, scale }]),
    );
  });
}

const layoutAt = runLayout();

const eased = (from: number, seconds: number, now: number) => {
  const part = Math.max(0, Math.min(1, (now - from) / seconds));
  return part * part * (3 - 2 * part);
};

/** What a phone's keypad screen says. */
export interface Keypad {
  code: string;
  digits: string;
  feedback: string;
  links: number;
}

function keypadOf(id: string, now: number): Keypad {
  const mine = ENTRIES.filter(({ by }) => by === id);
  const typing = mine.find(({ at }) => at > now);
  const left = typing ? Math.ceil((typing.at - now) / DIGIT_SECONDS) : 4;
  const last = mine.findLast(({ at }) => at <= now);
  return {
    code: codeOf.get(id)!,
    digits: typing ? typing.code.slice(0, Math.max(0, 4 - left)) : "",
    feedback: last && now - last.at < FEEDBACK_SECONDS ? `Linked with ${last.code}` : "",
    links: ENTRIES.filter(({ at, link }) => at <= now && link.includes(id)).length,
  };
}

/** What a phone's screen shows until scrubbing. */
export interface PhoneScreen {
  /** How far the code is from the middle of the camera's view, from 1 to 0, and the way it came, as an angle. */
  away: number;
  from: number;
  /** Whether the camera has the code. */
  found: boolean;
  /** How much of the keypad is showing over the camera, from 0 to 1. */
  joined: number;
  keypad: Keypad;
}

function screenOf(id: string, now: number): PhoneScreen {
  const { at, from } = JOINS.get(id)!;
  const found = at - READ_SECONDS;
  return {
    away: 1 - eased(found - SLIDE_SECONDS, SLIDE_SECONDS, now),
    from,
    found: now >= found,
    joined: eased(at, OPEN_SECONDS, now),
    keypad: keypadOf(id, now),
  };
}

const pointerAt = (now: number): Pointer =>
  now >= SWEEP && now < LIFTED + 0.1 ? thumbAt(now - SWEEP) : null;

/** How lit the app makes each phone at `now`, before it glides there. */
export function litAt(now: number): ReadonlyMap<string, number> {
  const pointer = pointerAt(now);
  return new Map([...PLACES].map(([id, place]) => [id, levelAt(place, [pointer], DEFAULT_SCRUB)]));
}

const GLIDE_SAMPLES = 8;

/** How lit each phone is. Phones follow over the scrub's glide, as they do in the app. */
function levelsAt(now: number): ReadonlyMap<string, number> {
  const recent = Array.from({ length: GLIDE_SAMPLES }, (_, i) =>
    pointerAt(now - (DEFAULT_SCRUB.glideMs / 1000) * (i / (GLIDE_SAMPLES - 1))),
  );
  return new Map(
    [...PLACES].map(([id, place]) => {
      const total = recent.reduce((sum, at) => sum + levelAt(place, [at], DEFAULT_SCRUB), 0);
      return [id, total / GLIDE_SAMPLES];
    }),
  );
}

/** Everything on screen at `now`, in seconds, worked out from that alone. */
export function storyAt(now: number) {
  return {
    /** How far through a sway everyone is: a whole one each sweep, so the scrubbing loops. */
    sway: (now / SWEEP_SECONDS) % 1,
    dots: layoutAt[Math.min(layoutAt.length - 1, Math.round(now * TICKS_PER_SECOND))],
    links: madeBy(now),
    scrubbing: now >= SCRUBBING,
    pointer: pointerAt(now),
    levels: levelsAt(now),
    /** How much of the front's QR code is showing. */
    code: eased(CODE_OPENS, 0.3, now) * (1 - eased(MAPPING, 0.3, now)),
    /** How much of what's on the phones is showing: it goes as the room steps on to scrubbing. */
    showing: 1 - eased(SCRUBBING, 0.25, now),
    screenOf: (id: string) => screenOf(id, now),
    /** The viewer's phone comes down from being looked at as the map spreads out. */
    lowered: eased(SPREAD - 1, 1.6, now),
  };
}
export type Moment = ReturnType<typeof storyAt>;
