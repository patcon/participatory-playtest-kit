import { Progress } from "@workspace/ui/components/shadcn/progress";
import { isEnough, neededTouches } from "./gate.ts";
import { touchingText } from "./wording.ts";

interface TouchBarProps {
  touching: number;
  here: number;
  thresholdPercent: number;
}

/** How many of the people here are touching, with a mark where there are enough. It turns green there. */
export function TouchBar({ touching, here, thresholdPercent }: TouchBarProps) {
  const needed = neededTouches(here, thresholdPercent);
  const max = Math.max(here, needed);
  const color = isEnough(touching, here, thresholdPercent)
    ? "[&_[data-slot=progress-track]>*]:bg-emerald-500"
    : "";
  return (
    <div className="relative w-full py-1">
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
  );
}
