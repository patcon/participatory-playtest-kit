import type { ReactNode } from "react";
import type { PlayerReport } from "../player/report.ts";
import { PlayheadLine } from "../PlayheadLine.tsx";

/** Where the video is, on a line under it with the time and its length, always the same height. `children` is anything the player needs said, at the end. */
export function Playhead({
  report,
  children,
}: {
  /** What the player last said; without times, the line is empty. */
  report: PlayerReport | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="flex h-10 shrink-0 items-center gap-3 px-3 text-xs text-muted-foreground tabular-nums">
      <PlayheadLine report={report} />
      {children}
    </div>
  );
}
