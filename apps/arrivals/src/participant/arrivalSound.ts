import type { Stage } from "./finale.ts";

/**
 * What a phone plays as the room fills: the deep note, or a sound program such as the jungle. It
 * follows the fill while people arrive and the count climbs, lands the finale, and starts over
 * for an arrival played again.
 */
export interface ArrivalSound {
  /** Follows how full the room is (0 to 1); with `soundBeforeJoin`, it plays quietly while the room is empty. */
  follow(fill: number, soundBeforeJoin: boolean): void;
  /** The threshold reached: the finale's hold, then a fade that rings out into the activity. */
  finale(): void;
  /** Back to the start, as if the room were empty, quickly and without a click. */
  restart(): void;
  silence(): void;
  dispose(): void;
}

/** What the sound does on reaching `stage` from `previous` (null on the first): `restart` also follows. */
export type NoteCue = "follow" | "restart" | "finale" | "silence" | "none";

/**
 * Following while people arrive and the count climbs. A climb straight after Arriving carries on
 * from it. Either one after the finale or the activity is the arrival again (Back), so it starts
 * over rather than bending the deep note's chord back down. The finale plays once, and rings out into the
 * activity; any other change silences it.
 */
export function noteCue(stage: Stage, previous: Stage | null): NoteCue {
  if (stage === "arriving" || stage === "climb") {
    return previous === "finale" || previous === "activity" ? "restart" : "follow";
  }
  if (stage === previous) {
    return "none";
  }
  if (stage === "finale") {
    return "finale";
  }
  return stage === "activity" && previous === "finale" ? "none" : "silence";
}
