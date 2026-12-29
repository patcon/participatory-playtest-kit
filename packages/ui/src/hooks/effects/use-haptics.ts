import { useEffect, useState } from "react";
import { WebHaptics } from "web-haptics";
import { CAN_VIBRATE } from "../../lib/haptics.ts";
import type { HapticMode } from "../../lib/haptics.ts";
import { useAudioRunning } from "./use-audio-running.ts";

export interface Haptics {
  mode: HapticMode;
  haptics: WebHaptics;
}

/** How this phone can play vibrations now, and what to give `playHaptic` to play them with. */
export function useHaptics(): Haptics {
  const [haptics] = useState(() => new WebHaptics());
  const audioRunning = useAudioRunning();
  useEffect(() => () => haptics.destroy(), [haptics]);
  return { mode: CAN_VIBRATE ? "vibrate" : audioRunning ? "sound" : "unavailable", haptics };
}
