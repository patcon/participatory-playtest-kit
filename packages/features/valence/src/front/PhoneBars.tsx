import { useState } from "react";
import { barLook } from "./phoneBar.ts";
import type { PhoneRow } from "./phoneSummary.ts";

/**
 * One phone: a bar from the centre towards −1 or +1, in the phone's own screen colour. No name or number.
 * Each half has its own fill, as wide as the valence reaches on that side and rounded at its outer
 * end, so a swing from one side to the other shrinks one into the centre line as the other grows.
 * A lifted finger turns the idle yellow at once and fades out slowly where it was, as `barLook` has it.
 * The track behind is the same colour, faint, so even a short bar shows its phone's colour.
 */
export function PhoneBar({
  row,
  className = "max-h-10 min-h-px flex-1 rounded-full",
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
  const fill = {
    backgroundColor: color,
    opacity: shown ? 1 : 0,
    // Fading out takes a second, so a lifted finger reads as yellow, then gone.
    transition: `width 200ms, background-color 100ms, opacity ${shown ? 200 : 1000}ms`,
  };
  return (
    <div
      className={`relative overflow-hidden transition-colors duration-300 ${className}`}
      // The track is the fill's colour, faint, as the playtest kit's emcee table had it.
      style={{ backgroundColor: `color-mix(in srgb, ${color} 35%, transparent)` }}
    >
      <div
        className="absolute inset-y-0 right-1/2 rounded-l-full"
        style={{ ...fill, width: `${Math.max(-v, 0) * 50}%` }}
      />
      <div
        className="absolute inset-y-0 left-1/2 rounded-r-full"
        style={{ ...fill, width: `${Math.max(v, 0) * 50}%` }}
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
