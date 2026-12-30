import type { CSSProperties } from "react";
import { isEnough, neededTouches } from "../gate.ts";
import { touchingText } from "../wording.ts";

/**
 * How many of the people here are touching, as a thin bar filling up between the video and the
 * canvas, or along when the canvas is under the video. A mark shows where there are enough, and it's
 * green from there. It has no text, and its mark stays inside it, as nothing may go over the video.
 */
export function TouchMeter({
  touching,
  here,
  thresholdPercent,
}: {
  touching: number;
  here: number;
  thresholdPercent: number;
}) {
  const needed = neededTouches(here, thresholdPercent);
  const max = Math.max(here, needed);
  const now = Math.min(touching, max);
  const color = isEnough(touching, here, thresholdPercent) ? "bg-emerald-500" : "bg-primary/60";
  const shares: CSSProperties & Record<"--now" | "--needed", string> = {
    "--now": `${(now / max) * 100}%`,
    "--needed": `${(needed / max) * 100}%`,
  };
  return (
    <div
      aria-label="Touching"
      aria-valuemax={max}
      aria-valuemin={0}
      aria-valuenow={now}
      aria-valuetext={touchingText(touching, here, thresholdPercent)}
      className="relative w-2 shrink-0 overflow-hidden bg-muted [@container_(orientation:portrait)]:h-2 [@container_(orientation:portrait)]:w-full"
      data-testid="touching"
      role="meter"
      style={shares}
    >
      <div
        className={`absolute bottom-0 left-0 h-(--now) w-full transition-[width,height,background-color] duration-300 motion-reduce:transition-none [@container_(orientation:portrait)]:h-full [@container_(orientation:portrait)]:w-(--now) ${color}`}
      />
      <div className="absolute bottom-[min(var(--needed),100%-3px)] left-0 h-[3px] w-full bg-foreground [@container_(orientation:portrait)]:bottom-0 [@container_(orientation:portrait)]:left-[min(var(--needed),100%-3px)] [@container_(orientation:portrait)]:h-full [@container_(orientation:portrait)]:w-[3px]" />
    </div>
  );
}
