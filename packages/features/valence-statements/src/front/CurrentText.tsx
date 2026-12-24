import { useCountdown } from "../hooks/effects/useCountdown.ts";

/** Keeps text legible over any dots, bars or traces: a halo in the page's own background. */
const HALO =
  "[text-shadow:0_0_0.08em_var(--background),0_0_0.25em_var(--background),0_0_0.6em_var(--background)]";

/** The text's size, by its length: to read from across a room without hiding the dots behind it, on any shape of screen. */
function fontSize(text: string): string {
  const [cqw, cqh] =
    text.length <= 60
      ? [3.6, 7]
      : text.length <= 140
        ? [3, 6]
        : text.length <= 280
          ? [2.5, 5]
          : [2.1, 4];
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
 * neighbourhoods' dots gather (between the corners' labels on a wide screen, else under them), and letting every press through, and the countdown to its capture. Nothing once every
 * item is saved.
 */
export function CurrentText({
  text,
  captureMs,
}: {
  text: string | null;
  captureMs: number | null;
}) {
  const seconds = useCountdown(captureMs);
  return (
    <div className="[container-type:size] pointer-events-none absolute inset-0 overflow-hidden">
      {text !== null && (
        <div className="absolute inset-x-0 top-[max(13cqh,7rem)] grid justify-items-center @6xl:top-[4cqh]">
          <p
            className={`max-w-[84cqw] animate-in @6xl:max-w-[70cqw] text-center leading-tight font-semibold text-balance break-words duration-1000 fade-in ${HALO}`}
            data-testid="current-text"
            key={text}
            style={{ fontSize: fontSize(text) }}
          >
            {text}
          </p>
        </div>
      )}
      {seconds !== null && <Countdown seconds={seconds} />}
    </div>
  );
}
