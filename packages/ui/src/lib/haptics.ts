import { WebHaptics } from "web-haptics";
import type { Vibration } from "web-haptics";
import { unlockedAudio } from "./audio.ts";
import { playBuzz } from "./buzz-sound.ts";

/**
 * Whether this phone vibrates for a web page: it has the Vibration API (Android, mostly), and the
 * page wasn't opened with `?haptics=sound`, which tries out the iPhone's buzzing sound on any phone.
 */
export const CAN_VIBRATE =
  WebHaptics.isSupported && new URLSearchParams(window.location.search).get("haptics") !== "sound";

/**
 * How this phone plays a vibration pattern: `vibrate` if it can (see `CAN_VIBRATE`);
 * `sound`, the buzzing played out loud, without one (iPhones) but with sound on; or `unavailable`.
 */
export type HapticMode = "vibrate" | "sound" | "unavailable";

/** Plays `pattern` once, the way `mode` says, and returns how to stop it. */
export function playHaptic(
  mode: HapticMode,
  haptics: WebHaptics,
  pattern: ReadonlyArray<Vibration>,
): () => void {
  const context = unlockedAudio();
  if (mode === "sound" && context) {
    return playBuzz(context, pattern);
  }
  if (mode === "vibrate") {
    void haptics.trigger([...pattern]);
  }
  return () => haptics.cancel();
}
