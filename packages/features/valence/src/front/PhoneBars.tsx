import { useState } from "react";
import { barLook } from "./phoneBar.ts";
import type { PhoneRow } from "./phoneSummary.ts";

/**
 * One phone: a bar from the centre towards −1 or +1, in the phone's own screen colour. No name or number.
 * The fill always spans the track's right half and is scaled from the centre line by the valence, a
 * negative scale mirroring it to the left, so a swing from one side to the other animates as one value:
 * the bar shrinks into 0 and grows out the other side, rather than its two edges moving separately.
 * A lifted finger turns the idle yellow at once and fades out slowly where it was, as `barLook` has it.
 */
export function PhoneBar({
  row,
  className = "max-h-10 min-h-px flex-1 rounded-sm",
}: {
  row: PhoneRow;
  /** Its size and corners: by default, a share of the front's column of bars. */
  className?: string;
}) {
  const [held, setHeld] = useState(row.v);
  const { v, color, shown } = barLook(row, held);
  const next = shown || row.activity === "arrived" ? v : held;
  if (next !== held) {
    setHeld(next);
  }
  return (
    <div className={`relative overflow-hidden bg-muted ${className}`}>
      <div
        className="absolute inset-y-0 left-1/2 w-1/2 origin-left"
        style={{
          backgroundColor: color,
          opacity: shown ? 1 : 0,
          transform: `scaleX(${v})`,
          // Fading out takes a second, so a lifted finger reads as yellow, then gone.
          transition: `transform 200ms, background-color 100ms, opacity ${shown ? 200 : 1000}ms`,
        }}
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
