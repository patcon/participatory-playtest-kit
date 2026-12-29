import { useSyncExternalStore } from "react";
import { onAudioChange, unlockedAudio } from "../../lib/audio.ts";

function isRunning(): boolean {
  return unlockedAudio()?.state === "running";
}

/**
 * Whether this page can play sound now: a tap has unlocked its AudioContext (see `unlockAudio`) and
 * the browser hasn't suspended it since. Re-renders when that changes, the first unlock included.
 */
export function useAudioRunning(): boolean {
  return useSyncExternalStore(onAudioChange, isRunning);
}
