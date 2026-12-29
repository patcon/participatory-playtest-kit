import { useEffect, useRef, useState } from "react";
import { createSprings } from "@workspace/touch-canvas";
import type { Pointer } from "../../scrub.ts";
import type { Place } from "../../spread.ts";

/** The longest a frame can count for, so a page that was hidden doesn't leap. */
const LONGEST_FRAME_S = 0.05;

/**
 * Other screens' circles, each following its pointer on the canvases' own spring, as its moves come from
 * the room in steps. A new one starts where it is; a lifted one goes.
 */
export function useSprung(pointers: ReadonlyMap<string, Pointer>): ReadonlyMap<string, Place> {
  const [springs] = useState(createSprings);
  const [shown, setShown] = useState<ReadonlyMap<string, Place>>(new Map());
  /** When they were last drawn moving, so new pointers carry on from then without losing a frame. */
  const drawnAt = useRef<number>(undefined);

  useEffect(() => {
    springs.aim(pointers);
    let id = requestAnimationFrame(function frame(now) {
      const since = (now - (drawnAt.current ?? now)) / 1000;
      const moving = springs.step(Math.min(LONGEST_FRAME_S, since));
      drawnAt.current = moving ? now : undefined;
      setShown(new Map([...springs.cursors].map(([key, { x, y }]) => [key, { x, y }])));
      if (moving) {
        id = requestAnimationFrame(frame);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [springs, pointers]);

  return shown;
}
