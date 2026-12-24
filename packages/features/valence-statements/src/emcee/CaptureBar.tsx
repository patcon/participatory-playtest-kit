import { useState } from "react";
import { CycleButton } from "@workspace/ui/components/cycle-button";
import type { CycleOption } from "@workspace/ui/components/cycle-button";
import { parseOneOf, useSessionState } from "@workspace/ui/hooks/use-session-state";
import type { CaptureAction } from "../feature.ts";
import { useCountdown } from "../hooks/effects/useCountdown.ts";
import { useJustChanged } from "../hooks/effects/useJustChanged.ts";
import { AddStatement } from "./AddStatement.tsx";
import { HoldToSpeak } from "./HoldToSpeak.tsx";

/** The shutter's delays, in seconds, as a phone's camera has them. */
const DELAYS = ["0", "3", "5", "10"] as const;
type Delay = (typeof DELAYS)[number];

const DELAY_OPTIONS: ReadonlyArray<CycleOption<Delay>> = DELAYS.map((value) => ({
  value,
  label: value === "0" ? "Timer off" : `${value} s`,
  title: value === "0" ? "Timer off: captures at once." : `Captures after ${value} s.`,
}));

/**
 * How long the shutter rests after a capture. A second tap, or one meant to cancel a countdown that
 * just ended, would otherwise capture the next statement, for good.
 */
const REST_MS = 1000;

/** A camera's shutter, showing the seconds left while a countdown runs, when a press calls it off. */
function Shutter({
  seconds,
  disabled,
  onPress,
}: {
  seconds: number | null;
  disabled: boolean;
  onPress: () => void;
}) {
  const label = seconds === null ? "Capture" : "Cancel capture";
  return (
    <button
      aria-label={label}
      className="group size-16 rounded-full border-4 border-foreground p-1 transition-opacity outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40"
      data-testid="shutter"
      disabled={disabled}
      onClick={onPress}
      title={label}
      type="button"
    >
      <span
        className={`grid size-full place-items-center rounded-full text-2xl font-semibold tabular-nums transition-transform group-active:scale-90 motion-reduce:transition-none ${seconds === null ? "bg-foreground text-background" : "bg-red-600 text-white"}`}
      >
        {seconds}
      </span>
    </button>
  );
}

/**
 * The emcee's bottom bar, in thumb's reach: a field to add statements, then hold to speak, the
 * shutter and its timer. The timer's pick lasts the tab's session.
 */
export function CaptureBar({
  captureMs,
  captures,
  canCapture,
  connected,
  act,
  onAdd,
}: {
  captureMs: number | null;
  /** How many statements are saved. */
  captures: number;
  /** Whether there's a statement to capture. */
  canCapture: boolean;
  connected: boolean;
  act: (action: CaptureAction) => Promise<void>;
  onAdd: (texts: Array<string>) => void;
}) {
  const [delay, setDelay] = useSessionState<Delay>(
    "valence-statements:timer",
    parseOneOf(DELAYS),
    "0",
  );
  const [sending, setSending] = useState(false);
  const seconds = useCountdown(captureMs);
  const resting = useJustChanged(captures, REST_MS);
  const press = () => {
    setSending(true);
    const action: CaptureAction =
      seconds === null ? { type: "capture", delayS: Number(delay) } : { type: "cancel" };
    void act(action).finally(() => setSending(false));
  };
  return (
    <div className="flex shrink-0 flex-col gap-3 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <AddStatement disabled={!connected} onAdd={onAdd} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <HoldToSpeak disabled={!connected} onText={(text) => onAdd([text])} />
        <Shutter
          disabled={!connected || !canCapture || sending || resting}
          onPress={press}
          seconds={seconds}
        />
        <CycleButton
          aria-label="Timer"
          className="h-11 rounded-full"
          onValueChange={setDelay}
          options={DELAY_OPTIONS}
          value={delay}
        />
      </div>
    </div>
  );
}
