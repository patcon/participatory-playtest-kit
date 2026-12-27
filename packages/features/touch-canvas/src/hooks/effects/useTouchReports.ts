import { useEffect, useEffectEvent, useState } from "react";
import type { Levels } from "@workspace/valence/feature";
import { createReporter } from "../../report.ts";
import type { Touch, TouchStreams } from "../../report.ts";
import { createPacer, SEND_MS } from "../../phone/pacer.ts";

/**
 * Sends each touch it's given as `createReporter` puts it, at `createPacer`'s pace. On mount it says
 * no finger is down, so the emcee sees who's here before they touch.
 */
export function useTouchReports(
  send: (samples: Partial<TouchStreams>) => void,
  levels: Levels,
): (touch: Touch) => void {
  const [pace] = useState(() => createPacer(SEND_MS));
  const [report] = useState(createReporter);
  const say = (touch: Touch) => {
    const samples = report(touch, levels);
    if (Object.keys(samples).length > 0) {
      send(samples);
    }
  };
  const arrive = useEffectEvent(() => say(null));
  useEffect(() => arrive(), []);
  return (touch) => pace(() => say(touch));
}
