import type { ReactNode } from "react";
import { Progress } from "@workspace/ui/components/shadcn/progress";
import type { PlayerReport } from "../player/report.ts";
import { clock } from "../wording.ts";

/** Where the video is, on a line under it with the time and its length, always the same height. `children` is anything the player needs said, at the end. */
export function Playhead({
  report,
  children,
}: {
  /** What the player last said; without times, the line is empty. */
  report: PlayerReport | undefined;
  children?: ReactNode;
}) {
  const times = report && "seconds" in report ? report : null;
  const [now, end] = times ? [clock(times.seconds), clock(times.duration)] : ["", ""];
  return (
    <div className="flex h-10 shrink-0 items-center gap-3 px-3 text-xs text-muted-foreground tabular-nums">
      <span data-testid="time">{now}</span>
      <Progress
        aria-label="Playhead"
        className="min-w-0 flex-1"
        getValueLabel={() => (times ? `${now} of ${end}` : "")}
        max={times?.duration || 1}
        value={times?.seconds ?? 0}
      />
      <span>{end}</span>
      {children}
    </div>
  );
}
