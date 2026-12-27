import { useEffect, useEffectEvent } from "react";
import type { RefObject } from "react";

/**
 * Calls `draw` every animation frame with `canvas`'s 2D context, the seconds since the last frame
 * (at most 0.05) and its size in CSS px, always the latest `draw` passed. The canvas keeps its
 * backing store at the screen's pixel ratio (at most 2) as it resizes.
 */
export function useCanvasFrames(
  canvas: RefObject<HTMLCanvasElement | null>,
  draw: (ctx: CanvasRenderingContext2D, dt: number, width: number, height: number) => void,
): void {
  const frame = useEffectEvent(draw);

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) {
      return;
    }
    let width = 0;
    let height = 0;
    const resize = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      const [w, h] = [Math.round(width * dpr), Math.round(height * dpr)];
      // Setting either clears the canvas, even to what it was, which a caller that skips frames would leave blank.
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    resize.observe(element);
    let last = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      id = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (width > 0 && height > 0) {
        frame(ctx, dt, width, height);
      }
    });
    return () => {
      cancelAnimationFrame(id);
      resize.disconnect();
    };
  }, [canvas]);
}
