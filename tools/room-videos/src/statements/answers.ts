import { PROTESTS, seededRng, shuffle } from "@workspace/datasets";
import { ME, PEOPLE } from "../audience.ts";

export type Answer = "agree" | "disagree" | "pass";
const ANSWERS: ReadonlyArray<Answer> = ["agree", "disagree", "pass"];

/** How people really voted on a statement, and what the viewer answers to it here. */
interface Vote extends Record<Answer, number> {
  /** Its number in the report. */
  comment: number;
  mine: Answer;
}

/**
 * Everyone's votes on each of `PROTESTS`, in its order, from the Polis report they're from, in Spanish,
 * as it was on 2026-12-31: https://pol.is/report/r29kkytnipymd3exbynkd
 */
const VOTES: ReadonlyArray<Vote> = [
  { comment: 128, agree: 517, disagree: 118, pass: 46, mine: "agree" },
  { comment: 70, agree: 567, disagree: 377, pass: 241, mine: "disagree" },
  { comment: 13, agree: 573, disagree: 125, pass: 100, mine: "agree" },
  { comment: 232, agree: 62, disagree: 156, pass: 24, mine: "disagree" },
];

/** How many of `people` give each answer, to split as the votes did: whoever's left over goes where the most was cut off. */
export function splitOf(votes: Record<Answer, number>, people: number): Record<Answer, number> {
  const all = votes.agree + votes.disagree + votes.pass;
  const share = (answer: Answer) => (votes[answer] * people) / all;
  const split = {
    agree: Math.floor(share("agree")),
    disagree: Math.floor(share("disagree")),
    pass: Math.floor(share("pass")),
  };
  const left = people - split.agree - split.disagree - split.pass;
  const cutOff = (answer: Answer) => share(answer) - split[answer];
  for (const answer of ANSWERS.toSorted((a, b) => cutOff(b) - cutOff(a)).slice(0, left)) {
    split[answer] += 1;
  }
  return split;
}

/** A statement, and what each person in the room answers to it. */
export interface Asked {
  text: string;
  split: Record<Answer, number>;
  answers: ReadonlyMap<string, Answer>;
}

/** The report's totals don't say who answered what, so chance does. */
const rng = seededRng(20);

/** What the room's asked, in order. */
export const ASKED: ReadonlyArray<Asked> = VOTES.map(({ mine, ...votes }, i) => {
  const split = splitOf(votes, PEOPLE.length);
  const everyone = ANSWERS.flatMap((answer) => Array.from({ length: split[answer] }, () => answer));
  const others = shuffle(everyone.toSpliced(everyone.indexOf(mine), 1), rng);
  return {
    text: PROTESTS.statements[i],
    split,
    answers: new Map(PEOPLE.map(({ id }) => [id, id === ME ? mine : others.pop()!])),
  };
});
