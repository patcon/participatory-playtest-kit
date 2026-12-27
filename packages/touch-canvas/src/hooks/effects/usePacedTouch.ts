import { useEffect, useEffectEvent, useState } from "react";
import { createPacer, SEND_MS } from "../../phone/pacer.ts";
import type { Touch } from "../../point.ts";

/**
 * Passes each touch it's given on to `say` at `createPacer`'s pace. On mount it says no finger is
 * down, so the emcee sees who's here before they touch.
 */
export function usePacedTouch(say: (touch: Touch) => void): (touch: Touch) => void {
  const [pace] = useState(() => createPacer(SEND_MS));
  const arrive = useEffectEvent(() => say(null));
  useEffect(() => arrive(), []);
  return (touch) => pace(() => say(touch));
}
