import { Progress } from "@workspace/ui/components/shadcn/progress";
import type { PlayerReport } from "./player/report.ts";
import { clock } from "./wording.ts";

/** How far a front's video has got, as a thin line, empty until its times are known. Red, as video players have it, to tell it from the touch bar. */
export function PlayheadLine({ report }: { report: PlayerReport | undefined }) {
  const times = report && "seconds" in report ? report : null;
  return (
    <Progress
      aria-label="Playhead"
      className="min-w-0 flex-1 [&_[data-slot=progress-track]>*]:bg-red-600"
      getValueLabel={() => (times ? `${clock(times.seconds)} of ${clock(times.duration)}` : "")}
      max={times?.duration || 1}
      value={times?.seconds ?? 0}
    />
  );
}
