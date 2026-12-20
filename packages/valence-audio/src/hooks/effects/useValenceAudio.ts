import { useEffect, useState, useSyncExternalStore } from "react";
import { createPlayer } from "../../player.ts";
import type { AudioChoice, AudioSignal } from "../../settings.ts";

export interface ValenceAudio {
  /** Whether this screen's audio is running: false while the browser waits for a tap. */
  running: boolean;
  /** Starts this screen's audio. Call it from a tap. */
  unlock: () => void;
}

/**
 * Plays `choice` from `signal` while `playing`, at `volume` (0 to 1). It swaps the sound when the
 * kind changes, configures it when the options do, and feeds it each signal; a null valence fades
 * it to silence over a few seconds, and a number fades it back. Stopping fades it out quickly. One
 * `AudioContext` per mounted hook, closed on unmount.
 */
export function useValenceAudio(
  choice: AudioChoice,
  signal: AudioSignal,
  { playing, volume }: { playing: boolean; volume: number },
): ValenceAudio {
  const [player] = useState(createPlayer);
  useEffect(() => {
    player.set({ playing, volume, choice, signal });
  }, [player, playing, volume, choice, signal]);
  useEffect(() => () => player.release(), [player]);
  const running = useSyncExternalStore(player.subscribe, player.running, () => false);
  return { running, unlock: player.unlock };
}
