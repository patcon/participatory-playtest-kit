import { ME, seeded } from "../audience.ts";
import type { Answer } from "./answers.ts";

/*
 * How people turn their phones over to answer. No one's turning was recorded, so the times and sizes here
 * are made up and tuned by eye. Only how still a phone is held comes from a real one.
 */

/** A turn to `roll`, from wherever the phone's got to. */
interface Turn {
  when: number;
  roll: number;
}

/** When a statement can be answered: from `opens`, and it's settled by `settled`. */
export interface Asking {
  opens: number;
  settled: number;
}

const HALF = Math.PI / 2;
/** How far from flat a strong and a weak answer are held, and how far from on edge a pass is. */
const STRONG = 0.08;
const WEAK = 0.95;
const PASS = 0.07;

/** How long someone takes to make up their mind, and to finish turning after it. */
const THINKS = { least: 0.3, most: 2.5 };
const TURN_SECONDS = 1.9;
/** Some turn part of the way, and then the rest. */
const HESITATES = { share: 0.3, least: 0.45, most: 0.8 };
/** And some shift a little once they're there. */
const SHIFTS = { share: 0.45, least: 0.9, most: 1.3, by: 0.14 };

/**
 * The sway of a phone that's held still: a slow one, as of breath, and quicker, smaller ones. In radians, they
 * come to what `chest-breathing-flip.jsonl`, in valence's `fixtures/`, spreads by, 0.0033, or up to twice that,
 * as a hand's less steady than the chest that phone was held to.
 */
const BREATH = 0.0033 * Math.SQRT2;
const UNSTEADY = [
  { least: 0.2, most: 0.33, size: 0.85 },
  { least: 0.5, most: 0.9, size: 0.42 },
  { least: 1.4, most: 2.3, size: 0.25 },
  { least: 5, most: 8, size: 0.12 },
];

const TICKS_PER_SECOND = 60;

/** `roll` kept to an answer's side: never past flat by choice, nor weaker than the weakest answer. */
function onSide(answer: Answer, roll: number): number {
  const [least, most] = {
    agree: [0, WEAK],
    disagree: [Math.PI - WEAK, Math.PI],
    pass: [HALF - 2 * PASS, HALF + 2 * PASS],
  }[answer];
  return Math.max(least, Math.min(most, roll));
}

/** How `id` turns their phone to give each of `answers`, at every tick until `seconds`: how far over it is, in radians. */
export function runRoll(
  seed: number,
  id: string,
  answers: ReadonlyArray<Asking & { answer: Answer }>,
  seconds: number,
): ReadonlyArray<number> {
  const random = seeded(seed);
  const between = (least: number, most: number) => least + random() * (most - least);
  const either = (most: number) => between(-most, most);

  function rollFor(answer: Answer): number {
    if (answer === "pass") {
      return HALF + either(PASS);
    }
    // Most who take a side hold it out well.
    const off = STRONG + (id === ME ? 0.1 : random() ** 1.7) * (WEAK - STRONG);
    return answer === "agree" ? off : Math.PI - off;
  }

  /** Not yet of any mind, but face up enough to read what's on it. */
  let holds = between(0.25, 0.8);
  let roll = holds;
  const turns = answers.flatMap(({ answer, opens, settled }): Array<Turn> => {
    const to = rollFor(answer);
    const latest = settled - TURN_SECONDS;
    const thinks = between(0, 1) ** 1.3;
    const when = Math.min(latest, opens + THINKS.least + thinks * (THINKS.most - THINKS.least));
    const from = holds;
    const shifted = to + either(answer === "pass" ? SHIFTS.by / 3 : SHIFTS.by);
    const hesitates = random() < HESITATES.share && Math.abs(to - from) > 1;
    const shifts = random() < SHIFTS.share;
    const pause = between(HESITATES.least, HESITATES.most);
    const later = between(SHIFTS.least, SHIFTS.most);
    holds = shifts ? onSide(answer, shifted) : to;
    return [
      ...(hesitates ? [{ when: when - pause / 2, roll: from + (to - from) * 0.45 }] : []),
      { when: hesitates ? when + pause / 2 : when, roll: to },
      ...(shifts ? [{ when: when + later, roll: holds }] : []),
    ];
  });

  // A spring draws the wrist round: how quick it is, how much it overshoots, and how gently it sets off are each person's own.
  const quick = between(5.5, 9);
  const damping = between(0.68, 0.98);
  const gentle = between(0.09, 0.17);
  const steadiness = between(1, 2);
  const sways = UNSTEADY.map(({ least, most, size }) => ({
    pace: 2 * Math.PI * between(least, most),
    phase: random() * 2 * Math.PI,
    size: BREATH * steadiness * size,
  }));

  const dt = 1 / TICKS_PER_SECOND;
  let speed = 0;
  let drawnTo = roll;
  return Array.from({ length: Math.ceil(seconds * TICKS_PER_SECOND) + 1 }, (_, tick) => {
    const now = tick * dt;
    const to = turns.findLast(({ when }) => when <= now)?.roll ?? turns[0].roll;
    if (now >= turns[0].when) {
      drawnTo += (to - drawnTo) * (1 - Math.exp(-dt / gentle));
    }
    speed += (quick * quick * (drawnTo - roll) - 2 * damping * quick * speed) * dt;
    roll += speed * dt;
    return (
      roll +
      sways.reduce((sum, { pace, phase, size }) => sum + size * Math.sin(pace * now + phase), 0)
    );
  });
}
