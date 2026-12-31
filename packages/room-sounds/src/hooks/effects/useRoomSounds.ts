import { useLayoutEffect, useState } from "react";
import { createRoomPlayer } from "../../player.ts";
import type { Wanted } from "../../player.ts";

/**
 * Plays the emcee's choice of sound for what happens in the room from now on, while `on`, each as this
 * screen draws it. Call it where the drawing is, so that each new one is looked at as it's drawn.
 */
export function useRoomSounds(wanted: Wanted): void {
  const [player] = useState(createRoomPlayer);
  // As the drawing goes into the page, not after it's painted, so the sound isn't a frame behind.
  useLayoutEffect(() => {
    player.look(wanted);
    return player.stop;
  }, [player, wanted]);
}
