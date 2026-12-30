import { useEffect, useEffectEvent, useRef } from "react";
import { recorder } from "../../recorder.ts";
import { dotsOf, linesOf } from "../../take.ts";
import type { Pad, Take } from "../../take.ts";

/** How long a line a finger leaves behind it, in seconds. */
const TRAIL_S = 1;

/** A take being shown again, since when by the page's clock in ms, or null until it's started. */
export interface Replay {
  take: Take;
  since: number | null;
}

/**
 * Draws the fingers each frame into the paths that have the refs it gives: the replay's, or else
 * those on the pad now. Says when the replay's over. `still` is whether to note fingers held still.
 */
export function useDrawing(pad: Pad, replay: Replay | null, still: boolean, onOver: () => void) {
  const trail = useRef<SVGPathElement>(null);
  const dots = useRef<SVGPathElement>(null);
  const over = useEffectEvent(onOver);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = performance.now();
      if (still) {
        recorder.still(now);
      }
      const at = replay ? (replay.since === null ? 0 : now - replay.since) / 1000 : now / 1000;
      const touches = replay ? replay.take.touches : recorder.recent(now);
      trail.current?.setAttribute("d", linesOf(touches, pad, at - TRAIL_S, at));
      dots.current?.setAttribute("d", dotsOf(touches, pad, at));
      if (replay && at > replay.take.seconds) {
        cancelAnimationFrame(frame);
        over();
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [pad, replay, still]);
  return { trail, dots };
}
