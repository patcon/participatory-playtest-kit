import { Progress } from "@workspace/ui/components/shadcn/progress";
import { isEnough, neededTouches } from "./gate.ts";
import { touchingText } from "./wording.ts";

interface TouchBarProps {
  touching: number;
  here: number;
  thresholdPercent: number;
}

/** How many of the people here are touching, with a mark where there are enough, and the numbers beside it. It turns green there. */
export function TouchBar({ touching, here, thresholdPercent }: TouchBarProps) {
  const needed = neededTouches(here, thresholdPercent);
  const max = Math.max(here, needed);
  const color = isEnough(touching, here, thresholdPercent)
    ? "[&_[data-slot=progress-track]>*]:bg-emerald-500"
    : "";
  return (
    <div className="flex items-center gap-3">
      <div className="relative min-w-0 flex-1 py-1">
        <Progress
          aria-label="Touching"
          className={`[&_[data-slot=progress-track]]:h-3 ${color}`}
          getValueLabel={() => touchingText(touching, here, thresholdPercent)}
          max={max}
          value={Math.min(touching, max)}
        />
        <div
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
          data-testid="needed"
          style={{ left: `${(needed / max) * 100}%` }}
        />
      </div>
      <span
        aria-hidden
        className="min-w-20 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums"
        data-testid="touching"
      >
        {touching}/{here} · needs {needed}
      </span>
    </div>
  );
}
