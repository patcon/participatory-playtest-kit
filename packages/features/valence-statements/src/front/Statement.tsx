import { useCountdown } from "../hooks/effects/useCountdown.ts";

/** Keeps text legible over any dots, bars or traces: a halo in the page's own background. */
const HALO =
  "[text-shadow:0_0_0.08em_var(--background),0_0_0.25em_var(--background),0_0_0.6em_var(--background)]";

/** The text's size, by its length: as large as reads from across a room and still fits, on any shape of screen. */
function fontSize(text: string): string {
  const [cqw, cqh] =
    text.length <= 60
      ? [5.5, 10.5]
      : text.length <= 140
        ? [4.5, 8.5]
        : text.length <= 280
          ? [3.6, 6.5]
          : [3, 5];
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
 * The statement people are answering, drifting slowly over the front's display (still with reduced
 * motion) and letting every press through, and the countdown to its capture. Nothing once every
 * statement is saved.
 */
export function Statement({ text, captureMs }: { text: string | null; captureMs: number | null }) {
  const seconds = useCountdown(captureMs);
  return (
    <div className="[container-type:size] pointer-events-none absolute inset-0 overflow-hidden">
      {text !== null && (
        <div className="absolute inset-0 grid place-items-center motion-safe:animate-drift-x">
          <div className="motion-safe:animate-drift-y">
            <p
              className={`max-w-[84cqw] animate-in text-center leading-tight font-semibold text-balance break-words duration-1000 fade-in ${HALO}`}
              data-testid="statement"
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
