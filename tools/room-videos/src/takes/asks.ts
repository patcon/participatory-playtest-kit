import type { Point } from "../thumb-arc.ts";

/** Something to be shown, and how. */
export interface Ask {
  id: string;
  name: string;
  /** What to show, as it's asked. */
  ask: string;
  /** Whether it's where the middle of everyone goes, or one person's thumb. */
  who: "everyone" | "one";
  /** Where in the video it plays from, in seconds, if it's an answer to the video. */
  from?: number;
  seconds: number;
  /** About where it starts, if that's known. */
  starts?: Point;
  /** What to say as it goes, for one with no video: from when, in seconds. */
  marks?: ReadonlyArray<{ at: number; says: string }>;
}

const MIDDLE: Point = { x: 0.56, y: 0.54 };

export const ASKS: ReadonlyArray<Ask> = [
  {
    id: "first-dream",
    name: "First “dream”",
    ask: "Show me where the middle of the group goes after the first “dream”, and as she keeps talking.",
    who: "everyone",
    from: 21 * 60 + 3,
    seconds: 13,
    starts: MIDDLE,
  },
  {
    id: "second-dream",
    name: "Second “dream”",
    ask: "Start where you left the group, then show me the push at the second “dream”.",
    who: "everyone",
    from: 21 * 60 + 15,
    seconds: 8,
  },
  {
    id: "settling",
    name: "Settling",
    ask: "Show me one person playing during the scrub, then settling before he talks.",
    who: "one",
    seconds: 7,
    marks: [
      { at: 0, says: "Scrubbing…" },
      { at: 3.4, says: "Landed on him" },
      { at: 4.6, says: "He’s talking" },
    ],
  },
  {
    id: "restless",
    name: "Restless",
    ask: "Show me one person playing with their thumb while nothing much is on. Lift off whenever you like.",
    who: "one",
    seconds: 10,
  },
  {
    id: "whole-clip",
    name: "Whole clip",
    ask: "Be one person watching the whole clip, and react as you would.",
    who: "one",
    from: 20 * 60 + 50,
    seconds: 32.6,
  },
];
