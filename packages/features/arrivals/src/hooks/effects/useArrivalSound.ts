import { unlockedAudio } from "../../participant/audio.ts";
import { useEffect, useRef } from "react";
import { CuedSound } from "../../participant/arrivalSound.ts";
import type { ArrivalSound } from "../../participant/arrivalSound.ts";
import { DeepNote } from "../../participant/deepNote.ts";
import type { Stage } from "../../participant/finale.ts";
import { JUNGLE } from "../../participant/soundscape/jungle.ts";
import { Soundscape } from "../../participant/soundscape/Soundscape.ts";
import type { Sound } from "../../feature.ts";

function create(ctx: AudioContext, sound: Sound): ArrivalSound {
  return sound === "jungle" ? new Soundscape(ctx, JUNGLE) : new DeepNote(ctx);
}

export function useArrivalSound(
  sound: Sound,
  stage: Stage,
  fill: number,
  soundBeforeJoin: boolean,
): void {
  const player = useRef<{ sound: Sound; cued: CuedSound } | null>(null);

  useEffect(() => {
    if (player.current?.sound !== sound) {
      player.current?.cued.dispose();
      const ctx = unlockedAudio();
      player.current = ctx ? { cued: new CuedSound(create(ctx, sound)), sound } : null;
    }
    player.current?.cued.show(stage, fill, soundBeforeJoin);
  }, [sound, stage, fill, soundBeforeJoin]);

  useEffect(
    () => () => {
      player.current?.cued.dispose();
      player.current = null;
    },
    [],
  );
}
