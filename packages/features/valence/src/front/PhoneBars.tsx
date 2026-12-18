import { useState } from "react";
import { useReplayBar } from "../hooks/effects/useReplayBar.ts";
import { barLook } from "./phoneBar.ts";
import type { PhoneRow } from "./phoneSummary.ts";
import { dropLeft, firstShown, nextShown } from "./shownRows.ts";
import type { ShownRow } from "./shownRows.ts";

/**
 * One phone: a bar from the centre towards −1 or +1, in the phone's own screen colour. No name or number.
 * Each half has its own fill, as wide as the valence reaches on that side and rounded at its outer
 * end, so a swing from one side to the other shrinks one into the centre line as the other grows.
 * It's drawn a beat behind the phone, gliding between the valences it sends (see `useReplayBar`).
 * A lifted finger turns the idle yellow at once and fades out slowly where it was, as `barLook` has it.
 * The track behind is the same colour, faint, so even a short bar shows its phone's colour.
 */
export function PhoneBar({
  row,
  className,
}: {
  row: PhoneRow;
  /** Its size and corners. */
  className: string;
}) {
  const look = barLook(row);
  const { track, negative, positive } = useReplayBar(look);
  const fill = {
    opacity: look.shown ? 1 : 0,
    // Fading out takes a second, so a lifted finger reads as yellow, then gone.
    transition: `opacity ${look.shown ? 200 : 1000}ms`,
  };
  return (
    <div className={`relative overflow-hidden ${className}`} ref={track}>
      <div className="absolute inset-y-0 right-1/2 rounded-l-full" ref={negative} style={fill} />
      <div className="absolute inset-y-0 left-1/2 rounded-r-full" ref={positive} style={fill} />
    </div>
  );
}

/** How long a bar takes to grow in or shrink away, its neighbours sliding to make room. */
const ENTER_EXIT = "duration-400 ease-out";

/** The bar's size by its status: full, or nothing (no height, gap, or opacity) as it leaves. */
const SIZES = {
  here: "mt-[clamp(1px,0.5vh,0.5rem)] max-h-10 min-h-px grow",
  arriving:
    "mt-[clamp(1px,0.5vh,0.5rem)] max-h-10 min-h-px grow starting:mt-0 starting:max-h-0 starting:min-h-0 starting:grow-0 starting:opacity-0",
  leaving: "mt-0 max-h-0 min-h-0 grow-0 opacity-0",
} satisfies Record<ShownRow["status"], string>;

/**
 * Every phone in the room as a bar, filling the height between them, with a line at 0. A phone
 * that joins grows in from nothing and one that leaves shrinks away at its last valence, the others
 * sliding to make room; those already there when the screen opens are just there. With reduced
 * motion they come and go at once (in a millisecond, so a leaving bar's transition still ends).
 */
export function PhoneBars({ phones }: { phones: ReadonlyArray<PhoneRow> }) {
  const [shown, setShown] = useState(() => firstShown(phones));
  const [seen, setSeen] = useState(phones);
  if (phones !== seen) {
    setSeen(phones);
    setShown(nextShown(shown, phones));
  }
  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-center">
      {shown.map(({ row, status }) => (
        <div
          className={`basis-0 transition-[margin-top,max-height,min-height,flex-grow,opacity] motion-reduce:duration-[1ms] ${ENTER_EXIT} ${SIZES[status]}`}
          key={row.id}
          onTransitionEnd={(event) => {
            if (status === "leaving" && event.target === event.currentTarget) {
              setShown((bars) => dropLeft(bars, row.id));
            }
          }}
        >
          <PhoneBar className="h-full rounded-full" row={row} />
        </div>
      ))}
      {shown.length > 0 && (
        <div aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-border" />
      )}
    </div>
  );
}
