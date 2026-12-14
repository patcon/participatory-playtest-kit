import type { Visual } from "../../shared/arrivals.ts";
import { NUMBERS_FADE_MS } from "./finale.ts";
import { backgroundAt, cssColor, inkOn } from "./visualLook.ts";

interface ArrivalCanvasProps {
  count: number;
  threshold: number;
  arrived: boolean;
  visual: Visual;
  showNumbers: boolean;
  inFinale: boolean;
}

export function fillOf(count: number, threshold: number, arrived: boolean): number {
  if (arrived) {
    return 1;
  }
  return threshold > 0 ? Math.min(count / threshold, 1) : 0;
}

export function ArrivalCanvas({
  count,
  threshold,
  arrived,
  visual,
  inFinale,
  showNumbers,
}: ArrivalCanvasProps) {
  const background = backgroundAt(visual, fillOf(count, threshold, arrived));
  const ink = arrived ? background : inkOn(background);
  const inkTransition = arrived ? `color ${NUMBERS_FADE_MS}ms ease` : "color 0.4s";

  return (
    <div
      aria-live="polite"
      className="absolute inset-0 flex flex-col items-center justify-center"
      style={{
        background: cssColor(background),
        color: cssColor(ink),
        transition: `background 0.8s ease, ${inkTransition}`,
      }}
    >
      {visual === "sundownLightning" && inFinale && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-lightning bg-white"
        />
      )}
      <div
        className={`flex flex-col items-center transition-opacity duration-500 ${showNumbers ? "opacity-100" : "opacity-0"}`}
      >
        <p className="text-[clamp(3rem,20cqw,10rem)] leading-none font-bold tracking-tighter tabular-nums">
          {count}
        </p>
        <p className="mt-[0.4em] text-[clamp(1rem,5cqw,2.5rem)] tabular-nums opacity-50">
          / {threshold}
        </p>
      </div>
    </div>
  );
}
