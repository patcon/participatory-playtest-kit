import type { TouchEnds } from "../lib/baselines.ts";
import { inkFor } from "./ink.ts";

interface TouchGuidesProps {
  fingerY: number | null;
  /** Where +1 (`high`) and −1 (`low`) are. */
  ends: TouchEnds;
  showLabels: boolean;
  /** On the idle colour (see `valenceColor`). */
  idle?: boolean;
}

/** Touch mode's +1 and −1 marks (where they're calibrated to, or the defaults), labelled if `showLabels`, and where the finger is while touching. */
export function TouchGuides({ fingerY, ends, showLabels, idle = false }: TouchGuidesProps) {
  const ink = inkFor(idle);
  const marks = [
    { at: ends.high, label: "+1" },
    { at: ends.low, label: "−1" },
  ];
  return (
    <div className={`pointer-events-none absolute inset-0 ${ink.shadow}`}>
      {marks.map(({ at, label }) => (
        <div className="absolute inset-x-6" key={label} style={{ top: `${at * 100}%` }}>
          <div className={`border-t-2 border-dashed ${ink.line}`} />
          {showLabels && (
            <span className={`absolute right-0 bottom-1 font-mono text-lg ${ink.text}`}>
              {label}
            </span>
          )}
        </div>
      ))}
      {fingerY !== null && (
        <div
          className={`absolute inset-x-0 border-t-4 ${ink.strongLine}`}
          style={{ top: `${fingerY * 100}%` }}
        />
      )}
    </div>
  );
}
