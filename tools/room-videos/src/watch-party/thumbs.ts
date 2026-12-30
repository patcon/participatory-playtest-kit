import { pointFor } from "../../../../packages/features/valence-canvas/src/geometry.ts";
import { ME, PEOPLE, seeded } from "../audience.ts";
import { eased } from "../eased.ts";
import { thumbArc } from "../thumb-arc.ts";
import type { Hand, Point } from "../thumb-arc.ts";

/** A thumb down on a phone, from one time until another. */
export interface Press {
  from: number;
  to: number;
}

/** A thumb going somewhere, from wherever its last move got it. */
interface Move {
  when: number;
  seconds: number;
  to: Point;
}

/** What someone's thumb does through the film: when it's down, and where it goes, each in order. */
export interface Script {
  presses: ReadonlyArray<Press>;
  moves: ReadonlyArray<Move>;
  /** Whose thumb it is, and how much it bends its paths. */
  hand: Hand;
  bend: number;
  /** How it's never quite still. */
  phase: number;
  pace: number;
}

/** When things happen that thumbs answer to, in the film's seconds. */
interface Cues {
  joinedAt: (id: string) => number;
  /** The emcee's skip to the clip, from when until when. */
  skips: number;
  skipped: number;
  /** When there are enough thumbs down for the clip to start. */
  enough: number;
  /** When the film plays a moment of the clip, by its time in the video. */
  whenPlays: (at: number) => number;
  /** Who lifts their thumb in the clip, from when until when. */
  lifts: ReadonlyMap<string, Press>;
}

/** "...I just struggle", in the opening, whose start is the film's: when those it divides answer it. */
const STRUGGLE = { from: 5.3, to: 6 };
const DIVIDED = 10;

/** In the video's seconds, when "a dream" has been said, and then each thing after it that lifts people more. */
const DREAM = 21 * 60 + 5.9;
const FAITH = 21 * 60 + 7.2;
const HOPE = 21 * 60 + 8.2;
const DRAWS_PEOPLE_HERE = 21 * 60 + 10.2;
const AMERICA_IS_FRAMED = 21 * 60 + 14.6;
const JUST_RIGHT = 21 * 60 + 17.4;
/** When people reach as far as they'll go: as "it's like a dream", the second time she says it, sinks in. */
const DREAM_AGAIN = { from: 21 * 60 + 20.65, to: 21 * 60 + 21.4 };
const LIFTING = [FAITH, HOPE, DRAWS_PEOPLE_HERE, AMERICA_IS_FRAMED, JUST_RIGHT];

/** How long after "dream" people answer it: the few most attentive, the last few, and everyone between. */
const QUICK = { people: 3, from: 0.1, to: 0.3 };
const SLOW = { people: 4, from: 1.8, to: 2.5 };
const MOST = { from: 0.5, to: 1.6 };
/** Someone whose thumb was up has it down this long before they answer. */
const BACK_FIRST = 0.4;
/** Who barely answers. */
const LUKEWARM = 2;

/** These hold off until the skip's done, so there are never enough down to play it before. */
const LATE = 6;
/** These never touch. */
const NEVER = 2;

const random = seeded(58);
/** Apart from the rest, so that hands can change with nothing else changing. */
const hands = seeded(7);
const RIGHT_HANDED = 0.8;
const between = (least: number, most: number) => least + random() * (most - least);

/** Everyone, those who'll play from the start first. The viewer's among them. */
export const ORDER: ReadonlyArray<string> = [
  ME,
  ...PEOPLE.map(({ id }) => ({ id, order: random() }))
    .filter(({ id }) => id !== ME)
    .toSorted((a, b) => a.order - b.order)
    .map(({ id }) => id),
];
const TOUCHING = ORDER.slice(0, -NEVER);
const PLAYERS = TOUCHING.slice(0, -LATE);

const anywhere = (): Point => ({ x: between(0.1, 0.9), y: between(0.1, 0.9) });
/**
 * Somewhere neutral, leaning no more than `lean` either way: mostly around midway between the ends,
 * and for some out towards neutral's own corner.
 */
const neutral = (lean: number) => pointFor(between(-lean, lean), between(0.1, 1.4));

/** How far one rush goes, as a share of the screen, and how long the thumb then stays. Most are small. */
const SMALL = { share: 0.6, least: 0.04, most: 0.14 };
const LARGE = { least: 0.35, most: 0.75 };
const STAYS = { least: 0.12, most: 0.9 };

/** Where a rush from `from` gets to: any way that keeps it on the screen. */
function rushFrom(from: Point): Point {
  const { least, most } = random() < SMALL.share ? SMALL : LARGE;
  for (;;) {
    // Another distance each time too, as from the middle there's no way far enough for the longest.
    const far = between(least, most);
    const way = between(0, 2 * Math.PI);
    const to = { x: from.x + far * Math.cos(way), y: from.y + far * Math.sin(way) };
    if (Math.min(to.x, to.y) > 0.06 && Math.max(to.x, to.y) < 0.94) {
      return to;
    }
  }
}

/** A thumb played with from one time until another: it rushes, stays, and rushes again, up now and then between. */
function play(from: number, to: number, starts = anywhere()) {
  const presses: Array<Press> = [];
  const moves: Array<Move> = [];
  let when = from;
  let at = starts;
  while (when < to) {
    const down = when;
    for (let rushes = 3 + Math.floor(random() * 4); rushes > 0 && when < to; rushes--) {
      const next = rushFrom(at);
      // A long one is faster, but still takes longer.
      const seconds = 0.09 + 0.2 * Math.hypot(next.x - at.x, next.y - at.y) + between(0, 0.05);
      moves.push({ when, seconds, to: next });
      at = next;
      // Squared, so most stays are short and a few are long.
      when += seconds + STAYS.least + (STAYS.most - STAYS.least) * random() ** 2;
    }
    presses.push({ from: down, to: Math.min(when, to) });
    const up = between(0.15, 0.4);
    if (when < to) {
      at = anywhere();
      moves.push({ when, seconds: up, to: at });
    }
    when += up;
  }
  return { presses, moves: moves.filter((move) => move.when < to) };
}

/** Where someone neutral rests: a few lean a little more. */
const resting = () => neutral(random() < 0.3 ? 0.3 : 0.17);

/** Neutral until "dream", each getting there at their own pace, with small drifts now and then. */
function listen(from: number, until: number): Array<Move> {
  const moves = [{ when: from, seconds: between(0.3, 0.8), to: resting() }];
  for (let when = from + between(1.8, 6); when < until; when += between(2.5, 6)) {
    moves.push({ when, seconds: between(0.25, 0.6), to: resting() });
  }
  return moves;
}

/** Straight up from somewhere by `rise`, as far as there's screen. */
const above = ({ x, y }: Point, rise: number): Point => ({
  x,
  y: Math.min(y, Math.max(0.1, y - rise)),
});

/**
 * Straight up from where they rested, at `jumps`, then over to the corner bit by bit after most of
 * what's said, and at the second "dream", a last push into it.
 */
function warm(jumps: number, rested: Point, whenPlays: Cues["whenPlays"]): Array<Move> {
  const up = above(rested, between(0.28, 0.46));
  const most = between(0.65, 0.98);
  const along = between(0.1, 0.8);
  const near = pointFor(most, along);
  // Never back down, or back towards the middle.
  const over = { x: Math.max(up.x, near.x), y: Math.min(up.y, near.y) };
  const climbs = LIFTING.flatMap((at) => {
    const when = whenPlays(at) + between(0, 1.1);
    return when > jumps + 0.8 && random() < 0.8 ? [when] : [];
  });
  return [
    { when: jumps, seconds: between(0.35, 0.6), to: up },
    ...climbs.map((when, i) => {
      const share = (i + 1) / climbs.length;
      const [x, y] = [up.x + (over.x - up.x) * share, up.y + (over.y - up.y) * share];
      return { when, seconds: between(0.5, 0.7) + between(0, 0.2), to: { x, y } };
    }),
    {
      when: whenPlays(between(DREAM_AGAIN.from, DREAM_AGAIN.to)),
      seconds: between(0.3, 0.5),
      to: pointFor(Math.max(most, between(0.94, 1)), between(0, 1)),
    },
  ];
}

/** Everyone's script, by whose it is. */
export function scriptsFor(cues: Cues): ReadonlyMap<string, Script> {
  const { joinedAt, skips, skipped, enough, whenPlays, lifts } = cues;
  /** Those who've had longest to start, alternately for and against. */
  const divided = PLAYERS.toSorted((a, b) => joinedAt(a) - joinedAt(b)).slice(0, DIVIDED);
  const dream = whenPlays(DREAM);

  /** All that's before they settle: a player's flicks, with a strong answer to "struggle" from some. */
  function arrive(id: string, settles: number) {
    const starts = joinedAt(id) + between(0.3, 0.6);
    const side = divided.indexOf(id);
    if (side === -1) {
      return play(starts, settles);
    }
    const answers = between(STRUGGLE.from, STRUGGLE.to);
    const done = skips + between(0.1, 0.8);
    const before = play(starts, answers);
    const to = pointFor((side % 2 ? -1 : 1) * between(0.85, 1), between(0, 1));
    const after = play(done, settles, to);
    return {
      presses: [...before.presses, { from: answers, to: done }, ...after.presses],
      moves: [...before.moves, { when: answers, seconds: between(0.22, 0.38), to }, ...after.moves],
    };
  }

  /** Players are neutral before the skip's done, so it isn't whoever it lands on that settles them. The late ones come down one by one after it, the second making enough. */
  const settlesAt = (id: string) => {
    const late = TOUCHING.indexOf(id) - PLAYERS.length;
    return late < 0 ? skipped - between(0.9, 2.5) : enough + (late - 1) * 0.6;
  };

  const answering = TOUCHING.map((id) => ({ id, order: lifts.has(id) ? 0.5 : random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ id }) => id);
  const jumpsAt = (id: string) => {
    const place = answering.indexOf(id);
    const { from, to } =
      place < QUICK.people ? QUICK : place >= answering.length - SLOW.people ? SLOW : MOST;
    return Math.max(dream + between(from, to), (lifts.get(id)?.to ?? 0) + BACK_FIRST);
  };
  const lukewarm = new Set(TOUCHING.filter((id) => id !== ME).slice(-LUKEWARM));

  return new Map(
    ORDER.map((id): [string, Script] => {
      const still = { phase: between(0, 6), pace: between(0.7, 1.3) };
      const hand: Hand = hands() < RIGHT_HANDED || id === ME ? "right" : "left";
      const thumb = { ...still, hand, bend: 0.8 + 0.4 * hands() };
      if (!TOUCHING.includes(id)) {
        return [id, { presses: [], moves: [], ...thumb }];
      }
      const settles = settlesAt(id);
      const arrived = PLAYERS.includes(id) ? arrive(id, settles) : { presses: [], moves: [] };
      const lift = lifts.get(id);
      const jumps = jumpsAt(id);
      const listened = listen(settles, dream);
      return [
        id,
        {
          presses: [
            ...arrived.presses,
            { from: settles, to: lift?.from ?? Infinity },
            ...(lift ? [{ from: lift.to, to: Infinity }] : []),
          ],
          moves: [
            ...arrived.moves,
            ...listened,
            ...(lukewarm.has(id)
              ? [{ when: jumps, seconds: 0.9, to: above(listened.at(-1)!.to, between(0.08, 0.2)) }]
              : warm(jumps, listened.at(-1)!.to, whenPlays)),
          ],
          ...thumb,
        },
      ];
    }),
  );
}

export const isDown = ({ presses }: Script, now: number) =>
  presses.some(({ from, to }) => now >= from && now < to);

const onScreen = (along: number) => Math.max(0.03, Math.min(0.97, along));

/** How far its `i`th move has got it. One cut short turns to the next from where it was. */
function movedTo(script: Script, i: number, now: number): Point {
  const { when, seconds, to } = script.moves[i];
  if (i === 0 || now >= when + seconds) {
    return to;
  }
  const from = movedTo(script, i - 1, when);
  return thumbArc(from, to, eased(when, seconds, now), script.hand, script.bend);
}

/** Where a thumb is, or would be if it were down. */
export function placeOf(script: Script, now: number): Point {
  const { moves, phase, pace } = script;
  const latest = moves.findLastIndex(({ when }) => when <= now);
  const { x, y } = movedTo(script, Math.max(0, latest), now);
  return {
    x: onScreen(x + 0.012 * Math.sin(now * 1.7 * pace + phase)),
    y: onScreen(y + 0.01 * Math.cos(now * 1.3 * pace + phase * 2)),
  };
}
