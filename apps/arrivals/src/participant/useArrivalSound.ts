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

/**
 * Plays the room's `sound` on the AudioContext the start tap unlocked: following `fill` while people
 * arrive and as the count climbs, and the finale each time the phone plays it. The finale is left to ring out
 * into the activity, which starts before its fade ends; any other change of stage silences it.
 * With `soundBeforeJoin`, it follows from a quiet opening rather than from silence. Changing `sound`
 * starts the new one where the old one was. Silent where no tap has unlocked audio.
 */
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
