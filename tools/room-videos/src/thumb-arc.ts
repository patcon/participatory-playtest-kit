import { PHONE_HEIGHT, PHONE_WIDTH } from "./stage.ts";

/** Somewhere on a phone's screen, from 0 to 1 across it and down it. */
export interface Point {
  x: number;
  y: number;
}

export type Hand = "left" | "right";

/** The joint at a thumb's base, which it swings around: off the bottom corner on its hand's side. */
const BASES: Record<Hand, Point> = { left: { x: -0.25, y: 1.1 }, right: { x: 1.25, y: 1.1 } };

/** How near the edges a path may bend, and how many points along it are checked against them. */
const EDGE = 0.03;
const CHECKS = 8;
/** The least a path bows, as a share of how far it goes: a thumb uncurls as it reaches, so even that isn't straight. */
const LEAST_BOW = 0.17;
/** How much of its bow a path tries to take, until it's on the screen: the other way, as a grip shifts, before nearly none. */
const BOWS = [1, 0.8, 0.6, -0.8, -0.6, 0.4, -0.4, 0.2];

const mix = (a: number, b: number, along: number) => a + (b - a) * along;

/** From one place to another in CSS pixels, as a turn is only round in a phone's own proportions. */
const between = (from: Point, to: Point): Point => ({
  x: (to.x - from.x) * PHONE_WIDTH,
  y: (to.y - from.y) * PHONE_HEIGHT,
});

const straight = (from: Point, to: Point, along: number): Point => ({
  x: mix(from.x, to.x, along),
  y: mix(from.y, to.y, along),
});

/** `along` the way from one place to another as the thumb swings about its base, reaching further or less far. */
function swung(from: Point, to: Point, along: number, base: Point): Point {
  const [a, b] = [between(base, from), between(base, to)];
  const reach = mix(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y), along);
  // Up is below 0, and the base is under the screen, so neither turn is ever past a half.
  const turn = mix(Math.atan2(-a.y, a.x), Math.atan2(-b.y, b.x), along);
  return {
    x: base.x + (reach * Math.cos(turn)) / PHONE_WIDTH,
    y: base.y - (reach * Math.sin(turn)) / PHONE_HEIGHT,
  };
}

/** How far a path bows from its straight line, in CSS pixels, `along` the way. */
function bowOf(from: Point, to: Point, hand: Hand, bend: number): (along: number) => Point {
  const base = BASES[hand];
  const across = between(from, to);
  const far = Math.hypot(across.x, across.y);
  const swing = (along: number) => between(straight(from, to, along), swung(from, to, along, base));
  if (far === 0) {
    return swing;
  }
  // Square to the line, on the side away from the base.
  const out = between(base, straight(from, to, 0.5));
  const side = Math.sign(across.x * out.y - across.y * out.x) || 1;
  const square = { x: (-across.y / far) * side, y: (across.x / far) * side };
  const middle = swing(0.5);
  const more = Math.max(0, LEAST_BOW * far - (middle.x * square.x + middle.y * square.y));
  return (along) => {
    const { x, y } = swing(along);
    // The knuckle leads the swing for some and trails it for others, so the bow isn't even.
    const uncurled = more * Math.sin(Math.PI * along ** bend);
    return { x: (x + square.x * uncurled) * bend, y: (y + square.y * uncurled) * bend };
  };
}

const fits = ({ x, y }: Point) => Math.min(x, y) >= EDGE && Math.max(x, y) <= 1 - EDGE;

/**
 * Where a thumb is, `along` the way from one place on a phone to another, from 0 to 1. It swings about
 * its base while its knuckle uncurls, so its path is never straight, and keeps to the screen. `bend` is
 * how much this thumb bows its paths, around 1.
 */
export function thumbArc(from: Point, to: Point, along: number, hand: Hand, bend = 1): Point {
  const bow = bowOf(from, to, hand, bend);
  const at = (part: number, share: number): Point => {
    const { x, y } = straight(from, to, part);
    const off = bow(part);
    return { x: x + (off.x * share) / PHONE_WIDTH, y: y + (off.y * share) / PHONE_HEIGHT };
  };
  const checked = Array.from({ length: CHECKS - 1 }, (_, i) => (i + 1) / CHECKS);
  const share = BOWS.find((some) => checked.every((part) => fits(at(part, some)))) ?? 0;
  return at(along, share);
}
