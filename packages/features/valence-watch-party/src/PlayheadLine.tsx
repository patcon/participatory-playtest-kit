import { Progress } from "@workspace/ui/components/shadcn/progress";
import type { PlayerReport } from "./player/report.ts";
import { clock } from "./wording.ts";

/**
 * How far a front's video has got, as a thin line between the time and the video's length, for a row.
 * Empty until its times are known. Red, as video players have it, to tell it from the touch bar.
 */
export function PlayheadLine({ report }: { report: PlayerReport | undefined }) {
  const times = report && "seconds" in report ? report : null;
  const [now, end] = times ? [clock(times.seconds), clock(times.duration)] : ["", ""];
  return (
    <>
      <span data-testid="time">{now}</span>
      <Progress
        aria-label="Playhead"
        className="min-w-0 flex-1 [&_[data-slot=progress-track]>*]:bg-red-600"
        getValueLabel={() => (times ? `${now} of ${end}` : "")}
        max={times?.duration || 1}
        value={times?.seconds ?? 0}
      />
      <span>{end}</span>
    </>
  );
}
