import { unlockedAudio } from "./audio.ts";
import { useEffect, useRef } from "react";
import { noteCue } from "./arrivalSound.ts";
import type { ArrivalSound } from "./arrivalSound.ts";
import { DeepNote } from "./deepNote.ts";
import type { Stage } from "./finale.ts";
import { JUNGLE } from "./soundscape/jungle.ts";
import { Soundscape } from "./soundscape/Soundscape.ts";
import type { Sound } from "../../shared/arrivals.ts";

function create(ctx: AudioContext, sound: Sound): ArrivalSound {
  return sound === "jungle" ? new Soundscape(ctx, JUNGLE) : new DeepNote(ctx);
}

export function useArrivalSound(
  sound: Sound,
  stage: Stage,
  fill: number,
  soundBeforeJoin: boolean,
): void {
  const player = useRef<ArrivalSound | null>(null);
  const lastStage = useRef<Stage | null>(null);

  useEffect(() => {
    const ctx = unlockedAudio();
    if (!ctx) {
      return;
    }
    const created = create(ctx, sound);
    player.current = created;
    return () => {
      created.dispose();
      player.current = null;
      lastStage.current = null;
    };
  }, [sound]);

  // Declared after the effect above, so on mount (and on a new sound) it runs once the player exists.
  useEffect(() => {
    const current = player.current;
    if (!current) {
      return;
    }
    const previous = lastStage.current;
    lastStage.current = stage;
    const cue = noteCue(stage, previous);
    if (cue === "restart") {
      current.restart();
    }
    if (cue === "follow" || cue === "restart") {
      current.follow(fill, soundBeforeJoin);
    } else if (cue === "finale") {
      current.finale();
    } else if (cue === "silence") {
      current.silence();
    }
  }, [sound, stage, fill, soundBeforeJoin]);
}
