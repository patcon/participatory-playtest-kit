import { useEffect, useEffectEvent } from "react";
import { useHaptics } from "@workspace/ui/hooks/effects/use-haptics";
import { playHaptic } from "@workspace/ui/lib/haptics";

/** How long each buzz is, one straight after another: short, so the strength keeps up with the circle. */
const BUZZ_MS = 160;
/** The least strength a motor can be felt at. */
const FAINTEST = 0.35;

/**
 * Buzzes while `on` and lit, more strongly the higher `level` (0 to 1) is. A phone that can't vibrate
 * (an iPhone) buzzes out loud instead, unless it's `sounding` already.
 */
export function useBuzz(on: boolean, level: number, sounding: boolean): void {
  const { mode, haptics } = useHaptics();
  const buzzing = on && level > 0 && (mode === "vibrate" || (mode === "sound" && !sounding));
  const buzz = useEffectEvent(() =>
    playHaptic(mode, haptics, [
      { duration: BUZZ_MS, intensity: FAINTEST + (1 - FAINTEST) * level },
    ]),
  );

  useEffect(() => {
    if (!buzzing) {
      return;
    }
    let stop = buzz();
    const timer = setInterval(() => {
      stop = buzz();
    }, BUZZ_MS);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [buzzing]);
}
