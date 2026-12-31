import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useDarkMode } from "@workspace/ui/hooks/use-dark-mode";
import type { FrontDisplay } from "../display.ts";
import { useCanvasFrames } from "@workspace/ui/hooks/effects/use-canvas-frames";
import { usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { drawDots, stepDots } from "./dots.ts";
import type { Dots } from "./dots.ts";

/**
 * Every phone as a dot, tied by invisible edges to every other: pulled towards those whose valence
 * is nearest now and pushed from the furthest, so like valences gather into neighbourhoods. Dots
 * wear their valence's colour (the idle yellow while idle, grey with none), fading to each new one
 * however coarse the resolution, and glow while their
 * valence moves. Each screen lays out its own dots each frame, in
 * the emcee's tuning, over the page's background. `controls` sit in the bottom right. The dots and
 * their glow keep below the top `clearTop` px, for words over them, easing to it as it changes.
 */
export function Neighbourhoods({
  streams,
  display,
  controls,
  clearTop = 0,
}: {
  streams: Streams;
  display: Extract<FrontDisplay, { kind: "neighbourhoods" }>;
  controls?: ReactNode;
  clearTop?: number;
}) {
  const phones = usePhones(streams);
  const dark = useDarkMode();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [dots] = useState<Dots>(() => ({ world: new Map(), top: 0 }));
  useCanvasFrames(canvas, (ctx, dt, width, height) => {
    const screen = { width, height, display, dark, clearTop };
    stepDots(dots, phones, dt, screen);
    ctx.clearRect(0, 0, width, height);
    drawDots(ctx, dots, phones, screen);
  });

  return (
    <div className="@container absolute inset-0 overflow-hidden" data-testid="neighbourhoods">
      <canvas className="size-full bg-background" ref={canvas} />
      <div className="absolute right-8 bottom-8 flex gap-2">{controls}</div>
    </div>
  );
}
