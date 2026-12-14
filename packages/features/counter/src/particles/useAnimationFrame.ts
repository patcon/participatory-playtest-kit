import { useEffect, useEffectEvent } from "react";

/** A frame's time is capped, so coming back to a throttled tab doesn't jump everything at once. */
const MAX_FRAME_S = 0.1;

/**
 * Calls `onFrame` before every repaint, with the seconds since the last, for as long as the
 * component is mounted. `onFrame` always sees the latest props, without restarting the loop.
 */
export function useAnimationFrame(onFrame: (seconds: number) => void): void {
  const frameEvent = useEffectEvent(onFrame);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      frameEvent(Math.min(MAX_FRAME_S, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
}
