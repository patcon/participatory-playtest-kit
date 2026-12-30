import { ME, PEOPLE, seeded } from "../audience.ts";
import { off, restless } from "../restless.ts";
import type { Move, Press } from "../restless.ts";
import { thumbArc } from "../thumb-arc.ts";
import type { Hand, Point } from "../thumb-arc.ts";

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

/**
 * When what's said in the clip moves people, in the video's seconds, from someone's own thumb as they
 * watched it, in `tools/motion-takes/takes/20261230212108525.json`. Only when, how fast and how far are
 * theirs: which way is each person's own. Lengths are in phone's widths.
 */
const BEATS = {
  /** A stir as "a dream" is being said. */
  stirs: { at: 21 * 60 + 5.61, seconds: 0.35, share: 0.5, by: { least: 0.05, most: 0.11 } },
  /** Then most of what they'll ever do, in one go. */
  jumps: { at: 21 * 60 + 6.22, seconds: 0.72 },
  /** A little more, on "hope". */
  more: { at: 21 * 60 + 8.46, seconds: 0.2, share: 0.65, by: { least: 0.04, most: 0.1 } },
  /** Easing back from it, and then hardly moving for ten seconds. */
  eases: { at: 21 * 60 + 9.4, seconds: 1.2, share: 0.75, by: { least: 0.05, most: 0.09 } },
  holds: { at: 21 * 60 + 10.9, seconds: 8, share: 0.8, by: { least: 0.02, most: 0.07 } },
  /** As "it's like a dream" is said, the second time, they gather, and then go as far as they'll go. */
  gathers: { at: 21 * 60 + 21.05, seconds: 0.35, share: 0.6, by: { least: 0.04, most: 0.08 } },
  pushes: { at: 21 * 60 + 21.92, seconds: 0.58 },
};

/** How much later than those the last people are. Most are nearer the first, and the viewer's right on them. */
const LATEST = { jumps: 1.3, after: 0.75 };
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
/** Everyone's restless their own way, apart from the rest too. */
const RESTLESS_SEED = 4001;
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

/**
 * Where the recorded thumbs were, and how far around that others' are: between the ends, up at
 * "attracted", first and then as far as it went, and down at "repelled". They never got right to a
 * corner, or anywhere near the other two.
 */
const PLACES = {
  rests: { x: 0.5, y: 0.54, across: 0.14, down: 0.12 },
  lands: { x: 0.79, y: 0.18, across: 0.1, down: 0.08 },
  ends: { x: 0.84, y: 0.1, across: 0.07, down: 0.05 },
  repelled: { x: 0.24, y: 0.76, across: 0.08, down: 0.06 },
};
type Place = keyof typeof PLACES;
/** A left thumb has further to go to the right, so it stops short. */
const LEFT_SHORT = { across: -0.07, down: 0.05 };
/** A few are this much further out than the rest. */
const OUTLIERS = { share: 0.12, by: 1.7 };
/** How much of where someone is around a place is their own, and the same at each. */
const OWN = 0.75;

/** Within 1 of 0 for two in three, and never past 3. */
const scattered = () => (random() + random() + random() - 1.5) * 2;
const around = (own: number) => own * OWN + scattered() * (1 - OWN);

/** Someone's places: each around where the recorded thumb was, by about as much and to the same side. */
function placesOf(hand: Hand) {
  const by = random() < OUTLIERS.share ? OUTLIERS.by : 1;
  const own = { across: scattered() * by, down: scattered() * by };
  return (place: Place): Point => {
    const { x, y, across, down } = PLACES[place];
    const short = hand === "left" && (place === "lands" || place === "ends") ? LEFT_SHORT : null;
    return {
      x: Math.max(0.08, Math.min(0.92, x + around(own.across) * across + (short?.across ?? 0))),
      y: Math.max(0.05, Math.min(0.88, y + around(own.down) * down + (short?.down ?? 0))),
    };
  };
}
type Places = ReturnType<typeof placesOf>;

/** Neutral until "dream", each getting there at their own pace, with small drifts now and then. */
function listen(from: number, until: number, places: Places): Array<Move> {
  const moves = [{ when: from, seconds: between(0.3, 0.8), to: places("rests") }];
  for (let when = from + between(1.8, 6); when < until; when += between(2.5, 6)) {
    moves.push({ when, seconds: between(0.25, 0.6), to: places("rests") });
  }
  return moves;
}

/** Which way "attracted" is from where they rest, in degrees clockwise from up. */
const ONWARD = 25;

const headed = (from: Point, degrees: number, by: number): Point => {
  const angle = (degrees * Math.PI) / 180;
  return off(from, by * Math.sin(angle), -by * Math.cos(angle));
};

/** What the clip does to someone who's `late` by a share of the most, from where they rested until its end. */
function moved(
  jumps: number,
  rested: Point,
  late: number,
  places: Places,
  whenPlays: Cues["whenPlays"],
) {
  let at = rested;
  const moves: Array<Move> = [];
  const go = (when: number, seconds: number, to: Point) => {
    moves.push({ when, seconds: seconds * between(0.85, 1.25), to });
    at = to;
  };
  /** A smaller one, that not everyone does, more or less towards `degrees`. */
  const small = (beat: "stirs" | "more" | "eases" | "holds" | "gathers", degrees: number) => {
    const { at: said, seconds, share, by } = BEATS[beat];
    const to = headed(at, degrees + between(-50, 50), between(by.least, by.most));
    const does = random() < share;
    const when = whenPlays(said) + late * (beat === "stirs" ? 0.2 : LATEST.after);
    // Whoever's thumb is only just back down has the first of them to miss.
    if (does && (beat !== "stirs" || when + seconds < jumps)) {
      go(when, seconds, to);
    }
  };

  small("stirs", between(-90, 90));
  go(jumps, BEATS.jumps.seconds, places("lands"));
  small("more", ONWARD);
  small("eases", ONWARD + 180);
  small("holds", ONWARD + 180);
  small("gathers", ONWARD);
  const pushes = whenPlays(BEATS.pushes.at) + late * LATEST.after;
  go(pushes, BEATS.pushes.seconds, places("ends"));
  return moves;
}

/** Everyone's script, by whose it is. */
export function scriptsFor(cues: Cues): ReadonlyMap<string, Script> {
  const { joinedAt, skips, skipped, enough, whenPlays, lifts } = cues;
  /** Those who've had longest to start, alternately for and against. */
  const divided = PLAYERS.toSorted((a, b) => joinedAt(a) - joinedAt(b)).slice(0, DIVIDED);
  const stirs = whenPlays(BEATS.stirs.at);

  /** All that's before they settle: a player's flicks, with a strong answer to "struggle" from some. */
  function arrive(id: string, settles: number, places: Places, play: ReturnType<typeof restless>) {
    const starts = joinedAt(id) + between(0.3, 0.6);
    const side = divided.indexOf(id);
    if (side === -1) {
      return play(starts, settles);
    }
    const answers = between(STRUGGLE.from, STRUGGLE.to);
    const done = skips + between(0.1, 0.8);
    const before = play(starts, answers);
    const to = places(side % 2 ? "repelled" : "ends");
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

  /** How late each person is, as a share of the most. */
  const lateness = new Map(TOUCHING.map((id) => [id, id === ME ? 0 : random() ** 1.7]));
  const jumpsAt = (id: string) =>
    Math.max(
      whenPlays(BEATS.jumps.at) + lateness.get(id)! * LATEST.jumps,
      (lifts.get(id)?.to ?? 0) + BACK_FIRST,
    );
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
      const places = placesOf(hand);
      const arrived = PLAYERS.includes(id)
        ? arrive(id, settles, places, restless(RESTLESS_SEED + ORDER.indexOf(id), hand))
        : { presses: [], moves: [] };
      const lift = lifts.get(id);
      const jumps = jumpsAt(id);
      const listened = listen(settles, stirs, places);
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
              ? [
                  {
                    when: jumps,
                    seconds: 0.9,
                    to: headed(listened.at(-1)!.to, 0, between(0.14, 0.36)),
                  },
                ]
              : moved(jumps, listened.at(-1)!.to, lateness.get(id)!, places, whenPlays)),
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

/** How far along a reach is, from 0 to 1: as smoothly as it can be done, which is how people's hands do it. */
const reaching = (part: number) => part ** 3 * (10 - 15 * part + 6 * part ** 2);

/** How far its `i`th move has got it. One cut short turns to the next from where it was. */
function movedTo(script: Script, i: number, now: number): Point {
  const { when, seconds, to, bend = 1 } = script.moves[i];
  if (i === 0 || now >= when + seconds) {
    return to;
  }
  const from = movedTo(script, i - 1, when);
  const along = reaching(Math.max(0, now - when) / seconds);
  return thumbArc(from, to, along, script.hand, script.bend * bend);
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
