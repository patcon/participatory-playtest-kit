import { seeded } from "./audience.ts";
import { PHONE_HEIGHT, PHONE_WIDTH } from "./stage.ts";
import type { Hand, Point } from "./thumb-arc.ts";

/** A thumb down on a phone, from one time until another. */
export interface Press {
  from: number;
  to: number;
}

/** A thumb going somewhere, from wherever its last move got it. */
export interface Move {
  when: number;
  seconds: number;
  to: Point;
  /** How much it bows its path, against how much this thumb does. */
  bend?: number;
}

/**
 * How a thumb with nothing to do moves, measured from one that was recorded, in
 * `tools/motion-takes/takes/20261230211015002.json`. It sweeps to and fro along a line, hardly stopping,
 * then fidgets at one end of it, and sweeps again. Lengths are in phone's widths, and times in seconds.
 */
const SWEEP = {
  strokes: { least: 5, most: 9 },
  /** The line's middle, and its way up from level, for a right thumb. */
  middle: { x: 0.52, y: 0.53 },
  turn: 54,
  length: 0.73,
  /** How far from the line's end a stroke stops. */
  miss: 0.09,
  /** Most strokes are quick, and some take their time. */
  quick: { least: 0.2, most: 0.26 },
  slow: { least: 0.33, most: 0.47, share: 0.35 },
  rests: { least: 0, most: 0.05 },
  bend: { least: 0.3, most: 0.9 },
};
const FIDGET = {
  moves: { least: 4, most: 7 },
  /** How far around the end of the line it goes. */
  reach: 0.09,
  seconds: { least: 0.12, most: 0.26 },
  rests: { least: 0, most: 0.06 },
  bend: { least: 1.2, most: 2.6 },
};
/** The recorded thumb only lifted at its end, so few do between a fidget and a sweep. */
const LIFT = { share: 0.2, least: 0.15, most: 0.4 };

/** How others differ from the one who was recorded, or a crowd would sweep as one. */
const OTHERS = {
  middle: { x: 0.14, y: 0.16 },
  turn: 28,
  length: { least: 0.75, most: 1.2 },
  pace: { least: 0.75, most: 1.1 },
  /** And how far each sweep's line is from their last, as they shift their grip. */
  shift: { middle: 0.04, turn: 7 },
};

interface Range {
  least: number;
  most: number;
}

const onScreen = (part: number) => Math.max(0.06, Math.min(0.94, part));

/** Somewhere `across` and `down` from a place, in phone's widths. */
export const off = ({ x, y }: Point, across: number, down: number): Point => ({
  x: onScreen(x + across),
  y: onScreen(y + (down * PHONE_WIDTH) / PHONE_HEIGHT),
});

/** Someone's restless thumb: gives what it does from one time until another, from `starts` if it's somewhere already. */
export function restless(seed: number, hand: Hand) {
  const random = seeded(seed);
  const between = ({ least, most }: Range) => least + random() * (most - least);
  const either = (most: number) => (random() * 2 - 1) * most;
  const count = ({ least, most }: Range) => least + Math.floor(random() * (most - least + 1));

  const middle = {
    x: SWEEP.middle.x + either(OTHERS.middle.x),
    y: SWEEP.middle.y + either(OTHERS.middle.y),
  };
  const turn = SWEEP.turn + either(OTHERS.turn);
  const length = SWEEP.length * between(OTHERS.length);
  const pace = between(OTHERS.pace);

  /** A left thumb's the same, the other way round. */
  const inHand = ({ x, y }: Point): Point => ({ x: hand === "left" ? 1 - x : x, y });

  /** One end of a line: up and out for 1, and down and in for -1. */
  function endOf(around: Point, degrees: number, side: number): Point {
    const [half, angle] = [(side * length) / 2, (degrees * Math.PI) / 180];
    return off(
      around,
      half * Math.cos(angle) + either(SWEEP.miss),
      -half * Math.sin(angle) + either(SWEEP.miss),
    );
  }

  return (from: number, to: number, starts?: Point) => {
    const presses: Array<Press> = [];
    const moves: Array<Move> = [];
    let when = from;
    let down = from;
    let side = random() < 0.5 ? 1 : -1;

    const go = (place: Point, seconds: number, bend: number, rest: number) => {
      moves.push({ when, seconds, to: inHand(place), bend });
      when += seconds + rest;
    };

    if (!starts) {
      go(endOf(middle, turn, -side), 0, 0, 0);
    }
    // Some are fidgeting when they're first seen, or are part of the way through a sweep.
    let strokes = Math.floor(random() * (SWEEP.strokes.most + 1));
    while (when < to) {
      const around = off(middle, either(OTHERS.shift.middle), either(OTHERS.shift.middle));
      const degrees = turn + either(OTHERS.shift.turn);
      for (; strokes > 0 && when < to; strokes--) {
        const taking = random() < SWEEP.slow.share ? SWEEP.slow : SWEEP.quick;
        const seconds = between(taking) * pace;
        go(endOf(around, degrees, side), seconds, between(SWEEP.bend), between(SWEEP.rests));
        side = -side;
      }
      const end = endOf(around, degrees, -side);
      for (let left = count(FIDGET.moves); left > 0 && when < to; left--) {
        const place = off(end, either(FIDGET.reach), either(FIDGET.reach));
        go(place, between(FIDGET.seconds) * pace, between(FIDGET.bend), between(FIDGET.rests));
      }
      strokes = count(SWEEP.strokes);
      if (when < to && random() < LIFT.share) {
        presses.push({ from: down, to: when });
        when += between(LIFT);
        down = when;
      }
    }
    if (down < to) {
      presses.push({ from: down, to });
    }
    return { presses, moves: moves.filter((move) => move.when < to) };
  };
}
