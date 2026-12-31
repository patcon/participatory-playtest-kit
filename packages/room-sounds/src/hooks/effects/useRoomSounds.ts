import { useEffect, useState } from "react";
import { createRoomPlayer } from "../../player.ts";
import type { Wanted } from "../../player.ts";

/**
 * Plays the emcee's choice of sound for what happens from now on in what this screen sees, while `on`.
 * `wanted` is undefined until the first view.
 */
export function useRoomSounds(wanted: Wanted | undefined): void {
  const [player] = useState(createRoomPlayer);
  useEffect(() => {
    if (wanted) {
      player.look(wanted);
    }
    return player.stop;
  }, [player, wanted]);
}
