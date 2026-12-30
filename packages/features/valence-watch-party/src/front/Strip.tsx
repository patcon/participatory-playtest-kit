import type { ReactNode } from "react";
import { neededTouches } from "../gate.ts";
import { TouchBar } from "../TouchBar.tsx";

/** The strip under the front's video, always the same height: how many are touching of how many must, and at the end, `children`, anything the player needs said. */
export function Strip({
  touching,
  here,
  thresholdPercent,
  children,
}: {
  touching: number;
  here: number;
  thresholdPercent: number;
  children?: ReactNode;
}) {
  return (
    <div className="flex h-20 shrink-0 items-center gap-4 border-t px-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          className="grid grid-cols-3 font-medium whitespace-nowrap tabular-nums sm:text-xl"
          data-testid="touching"
        >
          <span>{touching} touching</span>
          <span className="text-center">needs {neededTouches(here, thresholdPercent)}</span>
          <span className="text-right">{here} connected</span>
        </div>
        <TouchBar here={here} thresholdPercent={thresholdPercent} touching={touching} />
      </div>
      {children}
    </div>
  );
}
