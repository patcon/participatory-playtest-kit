import type { Stage } from "./finale.ts";

export interface ArrivalSound {
  follow(fill: number, soundBeforeJoin: boolean): void;
  finale(): void;
  restart(fill: number, soundBeforeJoin: boolean): void;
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

export class CuedSound {
  #sound: ArrivalSound;
  #stage: Stage | null = null;

  constructor(sound: ArrivalSound) {
    this.#sound = sound;
  }

  show(stage: Stage, fill: number, soundBeforeJoin: boolean): void {
    const cue = noteCue(stage, this.#stage);
    this.#stage = stage;
    switch (cue) {
      case "follow":
        this.#sound.follow(fill, soundBeforeJoin);
        break;
      case "restart":
        this.#sound.restart(fill, soundBeforeJoin);
        break;
      case "finale":
        this.#sound.finale();
        break;
      case "silence":
        this.#sound.silence();
        break;
      case "none":
        break;
    }
  }

  dispose(): void {
    this.#sound.dispose();
  }
}
