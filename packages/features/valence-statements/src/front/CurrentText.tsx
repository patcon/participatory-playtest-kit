import type { Ref } from "react";
import { useCountdown } from "../hooks/effects/useCountdown.ts";

/** Keeps text legible over any dots, bars or traces: a halo in the page's own background. */
const HALO =
  "[text-shadow:0_0_0.08em_var(--background),0_0_0.25em_var(--background),0_0_0.6em_var(--background)]";

/** The text's size, by its length: to read from across a room without hiding the dots behind it, on any shape of screen. */
function fontSize(text: string): string {
  const [cqw, cqh] = text.length <= 60 ? [3.6, 7] : [3, 6];
  return `clamp(1.125rem, min(${cqw}cqw, ${cqh}cqh), 9rem)`;
}

/** The seconds left, large, at the bottom. */
function Countdown({ seconds }: { seconds: number }) {
  return (
    <p
      aria-label={`Capturing in ${seconds} s`}
      className={`absolute inset-x-0 bottom-[3cqh] text-center text-[max(4rem,28cqmin)] leading-none font-semibold tabular-nums ${HALO}`}
      data-testid="countdown"
      role="timer"
    >
      {seconds}
    </p>
  );
}

/**
 * The current item's text, still near the top of the front's display, above where the
 * neighbourhoods' dots gather, and letting every press through, and the countdown to its capture.
 * It's between the phones' count and mean on a wide screen, else under them and the axis's ends that
 * bars and traces have. Nothing once every item is saved. `ref` is on a box from the display's top
 * to the text's bottom, for its height.
 */
export function CurrentText({
  text,
  captureMs,
  ref,
}: {
  text: string | null;
  captureMs: number | null;
  ref: Ref<HTMLDivElement>;
}) {
  const seconds = useCountdown(captureMs);
  return (
    <div className="[container-type:size] pointer-events-none absolute inset-0 overflow-hidden">
      {text !== null && (
        <div className="absolute inset-x-0 top-0" ref={ref}>
          <div className="grid justify-items-center pt-[max(13cqh,7rem)] @6xl:pt-[4cqh]">
            <p
              className={`max-w-[84cqw] animate-in @6xl:max-w-[70cqw] text-center leading-tight font-semibold text-balance break-words duration-1000 fade-in ${HALO}`}
              data-testid="current-text"
              key={text}
              style={{ fontSize: fontSize(text) }}
            >
              {text}
            </p>
          </div>
        </div>
      )}
      {seconds !== null && <Countdown seconds={seconds} />}
    </div>
  );
}
