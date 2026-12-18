import { useEffect, useRef, useState } from "react";
import { followStep } from "../../remote/lib/follow.ts";

/** Close enough to the reading to stop drawing and show it exactly. */
const SETTLED = 0.0005;

function prefersReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * `target`, drawn so it glides there each animation frame (see `followStep`) rather than jumping
 * with each reading. Null at once with no reading; from null, at the new reading at once, so a new
 * touch starts where it lands. With reduced motion, the reading as it comes.
 */
export function useFollow(target: number | null): number | null {
  const [shown, setShown] = useState(target);
  const at = useRef(target);

  useEffect(() => {
    if (target === null || at.current === null || prefersReducedMotion()) {
      at.current = target;
      setShown(target);
      return;
    }
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const x = followStep(at.current ?? target, target, now - last);
      last = now;
      const settled = Math.abs(target - x) < SETTLED;
      at.current = settled ? target : x;
      setShown(at.current);
      if (!settled) {
        id = requestAnimationFrame(frame);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [target]);

  return shown;
}
