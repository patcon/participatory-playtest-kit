import type { Happening } from "./watch.ts";

/** Where a screen draws people now, in its own pixels. A new `dots` each time any moves. */
export interface Drawn {
  dots: ReadonlyMap<string, { x: number; y: number }>;
  stage: { width: number; height: number };
  /** How close two have to be to look as if they've met. */
  near: number;
}

/** What hasn't been seen by now isn't going to be, such as while the page was hidden. */
const LONGEST_WAIT_MS = 2000;
/** Closing by less than this many pixels from one drawing to the next, two are as near as they'll get. */
const STOPPED_PX = 0.5;

interface Waiting {
  happening: Happening;
  since: number;
  /** How far apart they were when last drawn. */
  apart: number;
}

/** How far the one furthest from the rest is from the nearest of them, or undefined if any isn't drawn. */
function apartOf(who: ReadonlyArray<string>, { dots }: Drawn): number | undefined {
  const at = who.flatMap((id) => dots.get(id) ?? []);
  if (at.length < who.length) {
    return undefined;
  }
  return Math.max(
    ...at.map((a) =>
      Math.min(...at.flatMap((b) => (a === b ? [] : [Math.hypot(a.x - b.x, a.y - b.y)]))),
    ),
  );
}

/** Whether they're all drawn on the stage, rather than on their way in from outside it. */
const onStage = (who: ReadonlyArray<string>, { dots, stage }: Drawn) =>
  who.every((id) => {
    const dot = dots.get(id);
    return dot && dot.x >= 0 && dot.x <= stage.width && dot.y >= 0 && dot.y <= stage.height;
  });

/**
 * Holds back what happened until it's seen to: an arrival until its dot is on the stage, and a link
 * until those it links have met, or are as near as they'll get. So a sound is in time with the
 * picture however fast that moves.
 */
export function untilDrawn() {
  let waiting: ReadonlyArray<Waiting> = [];
  let last: Drawn["dots"] | undefined;

  /** What to go on waiting for, or undefined once it's seen. */
  function wait(item: Waiting, drawn: Drawn, moved: boolean): Waiting | undefined {
    const { what, who } = item.happening;
    if (what === "leaving" || (what === "arriving" && onStage(who, drawn))) {
      return undefined;
    }
    const apart = what === "linking" ? apartOf(who, drawn) : undefined;
    if (apart === undefined) {
      return item;
    }
    const stopped = moved && apart > item.apart - STOPPED_PX;
    return apart <= drawn.near || stopped ? undefined : { ...item, apart };
  }

  /** Takes what has just happened, at `now` in milliseconds, and gives all that's seen as of this drawing. */
  return (happened: ReadonlyArray<Happening>, drawn: Drawn, now: number): Array<Happening> => {
    const moved = drawn.dots !== last;
    last = drawn.dots;
    const seen: Array<Happening> = [];
    const fresh = happened.map((happening) => ({ happening, since: now, apart: Infinity }));
    waiting = [...waiting, ...fresh].flatMap((item) => {
      const next = wait(item, drawn, moved);
      if (!next) {
        seen.push(item.happening);
      }
      return next && now - next.since < LONGEST_WAIT_MS ? [next] : [];
    });
    return seen;
  };
}
