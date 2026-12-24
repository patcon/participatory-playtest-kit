import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useDarkMode } from "@workspace/ui/hooks/use-dark-mode";
import type { FrontDisplay } from "../display.ts";
import { useCanvasFrames } from "../hooks/effects/useCanvasFrames.ts";
import { usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { fade } from "./fade.ts";
import { dotRadius, motion, step } from "./neighbourhoods.ts";
import type { World } from "./neighbourhoods.ts";

/**
 * Every phone as a dot, tied by invisible edges to every other: pulled towards those whose valence
 * is nearest now and pushed from the furthest, so like valences gather into neighbourhoods. Dots
 * wear their valence's colour (the idle yellow while idle, grey with none), fading to each new one
 * however coarse the resolution, and glow while their
 * valence moves. Each screen lays out its own dots each frame, in
 * the emcee's tuning, over the page's background. `controls` sit in the bottom right.
 */
export function Neighbourhoods({
  streams,
  display,
  controls,
}: {
  streams: Streams;
  display: Extract<FrontDisplay, { kind: "neighbourhoods" }>;
  controls?: ReactNode;
}) {
  const phones = usePhones(streams);
  const dark = useDarkMode();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [world] = useState<World>(() => new Map());
  useCanvasFrames(canvas, (ctx, dt, width, height) => {
    const { tuning } = display;
    step(world, phones, dt, width, height, tuning);
    ctx.clearRect(0, 0, width, height);
    const radius = dotRadius(width, height);
    for (const { id, v, activity } of phones) {
      const body = world.get(id);
      if (!body) {
        continue;
      }
      body.shown = fade(body.shown, v, dt, {
        idle: activity === "idle",
        zero: dark ? "grey" : "white",
        easing: display.easing,
      });
      const colour = `rgb(${body.shown.rgb.join(" ")})`;
      const m = v === null ? 0 : Math.abs(motion(body, tuning));
      if (m > 0.12) {
        ctx.globalAlpha = 0.28 * m;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(body.x, body.y, radius * (1.3 + 3 * m), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(body.x, body.y, radius, 0, Math.PI * 2);
      ctx.fill();
      // White dots at 0 need an edge to show on a light background.
      if (!dark) {
        ctx.strokeStyle = "rgb(0 0 0 / 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  });

  return (
    <div className="@container absolute inset-0 overflow-hidden" data-testid="neighbourhoods">
      <canvas className="size-full bg-background" ref={canvas} />
      <div className="absolute right-8 bottom-8 flex gap-2">{controls}</div>
    </div>
  );
}
