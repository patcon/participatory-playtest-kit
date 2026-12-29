import { useHaptics } from "@workspace/ui/hooks/effects/use-haptics";
import { playHaptic } from "@workspace/ui/lib/haptics";
import type { HapticMode } from "@workspace/ui/lib/haptics";
import { useEffect } from "react";
import type { Vibration } from "web-haptics";

/** A timer that fires a moment early would otherwise schedule a second buzz straight after. */
const MIN_WAIT_MS = 100;

/**
 * Plays `pattern` every `periodMs` while mounted, starting on whole multiples of `periodMs` by this
 * phone's clock. Phones' clocks agree to within a fraction of a second, so phones with the same
 * pattern buzz in step, and two pressed together feel like one. Vibrating needs no permission, only
 * an earlier tap on the page (the start screen's), as does sound.
 */
export function useHapticLoop(pattern: ReadonlyArray<Vibration>, periodMs: number): HapticMode {
  const { mode, haptics } = useHaptics();

  useEffect(() => {
    if (mode === "unavailable") {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    let stop = () => {};
    // Re-aimed at the clock every time, so the loop doesn't drift the way `setInterval` would.
    const next = () => {
      const wait = periodMs - (Date.now() % periodMs);
      timer = setTimeout(
        () => {
          stop = playHaptic(mode, haptics, pattern);
          next();
        },
        wait < MIN_WAIT_MS ? wait + periodMs : wait,
      );
    };
    next();
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [haptics, mode, pattern, periodMs]);

  return mode;
}
