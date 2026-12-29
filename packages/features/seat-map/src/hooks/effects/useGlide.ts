import { useEffect, useRef, useState } from "react";
import type { Place } from "../../spread.ts";

/**
 * How long it takes to reach a new place. A moving circle comes from the room about every 65 ms (its 50 ms
 * batch, then the wait for the next sample), and up to 100 ms on a busy machine, as measured: longer than
 * that, so it's still on its way as the next comes, and a steady sweep is drawn at a steady speed.
 */
const GLIDE_MS = 120;

/** `target`, drawn so it glides to each new place rather than jumping there. The first is where it starts. */
export function useGlide({ x, y }: Place): Place {
  const [shown, setShown] = useState<Place>({ x, y });
  const at = useRef<Place>({ x, y });
  /** When it was last drawn on its way, so the next glide carries on from then without losing a frame. */
  const drawnAt = useRef<number>(undefined);

  useEffect(() => {
    const from = at.current;
    if (from.x === x && from.y === y) {
      drawnAt.current = undefined;
      return;
    }
    const began = drawnAt.current ?? performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const way = Math.max(0, Math.min(1, (now - began) / GLIDE_MS));
      at.current =
        way === 1 ? { x, y } : { x: from.x + (x - from.x) * way, y: from.y + (y - from.y) * way };
      drawnAt.current = way < 1 ? now : undefined;
      setShown(at.current);
      if (way < 1) {
        id = requestAnimationFrame(frame);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [x, y]);

  return shown;
}
