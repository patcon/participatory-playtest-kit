import type { Stage } from "./finale.ts";

export interface ArrivalSound {
  follow(fill: number, soundBeforeJoin: boolean): void;
  finale(): void;
  /** Back to the start, as if the room were empty, quickly and without a click. */
  restart(): void;
  silence(): void;
  dispose(): void;
}

export type NoteCue = "follow" | "restart" | "finale" | "silence" | "none";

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
