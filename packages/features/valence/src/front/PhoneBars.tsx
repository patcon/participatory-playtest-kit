import { useState } from "react";
import { valenceColor } from "../remote/lib/valenceColor.ts";
import type { PhoneRow } from "./phoneSummary.ts";

/**
 * One phone: a bar from the centre towards −1 or +1, in the phone's own screen colour. No name or number.
 * The fill always spans the track's right half and is scaled from the centre line by the valence, a
 * negative scale mirroring it to the left, so a swing from one side to the other animates as one value:
 * the bar shrinks into 0 and grows out the other side, rather than its two edges moving separately.
 * With no valence (a lifted finger) it fades out where the last one left it.
 */
export function PhoneBar({
  row,
  className = "max-h-10 min-h-px flex-1 rounded-sm",
}: {
  row: PhoneRow;
  /** Its size and corners: by default, a share of the front's column of bars. */
  className?: string;
}) {
  const [lastV, setLastV] = useState(row.v);
  if (row.v !== null && row.v !== lastV) {
    setLastV(row.v);
  }
  const v = row.v ?? lastV ?? 0;
  return (
    <div className={`relative overflow-hidden bg-muted ${className}`}>
      <div
        className={`absolute inset-y-0 left-1/2 w-1/2 origin-left transition-[transform,background-color,opacity] duration-200 ${row.v === null ? "opacity-0" : ""}`}
        style={{ backgroundColor: valenceColor(row.v), transform: `scaleX(${v})` }}
      />
    </div>
  );
}

/** Every phone in the room as a bar, filling the height between them, with a line at 0. */
export function PhoneBars({ phones }: { phones: ReadonlyArray<PhoneRow> }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-[clamp(1px,0.5vh,0.5rem)]">
      {phones.map((row) => (
        <PhoneBar key={row.id} row={row} />
      ))}
      <div aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-border" />
    </div>
  );
}
