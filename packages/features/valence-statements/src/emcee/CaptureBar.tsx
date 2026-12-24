import { useState } from "react";
import { CycleButton } from "@workspace/ui/components/cycle-button";
import type { CycleOption } from "@workspace/ui/components/cycle-button";
import { parseOneOf, useSessionState } from "@workspace/ui/hooks/use-session-state";
import { usePhones } from "@workspace/valence/parts";
import type { Streams } from "@workspace/valence/parts";
import type { CaptureAction } from "../feature.ts";
import type { Item } from "../playlist.ts";
import { useCountdown } from "../hooks/effects/useCountdown.ts";
import { useJustChanged } from "../hooks/effects/useJustChanged.ts";
import { Composer } from "./Composer.tsx";

/** The shutter's delays, in seconds, as a phone's camera has them. */
const DELAYS = ["0", "3", "5", "10"] as const;
type Delay = (typeof DELAYS)[number];

const DELAY_OPTIONS: ReadonlyArray<CycleOption<Delay>> = DELAYS.map((value) => ({
  value,
  label: value === "0" ? "Timer off" : `${value} s`,
  title: value === "0" ? "Timer off: captures at once." : `Captures after ${value} s.`,
}));

/** Where a new item goes: on the front now, ahead of the rest, or after them all. */
const PLACES = ["front", "end"] as const;
export type Place = (typeof PLACES)[number];

const PLACE_OPTIONS: ReadonlyArray<CycleOption<Place>> = [
  { value: "front", label: "Add to front", title: "New statements go on the front now." },
  { value: "end", label: "Add to end", title: "New statements go to the end." },
];

/**
 * How long the shutter rests after a capture. A second tap, or one meant to cancel a countdown that
 * just ended, would otherwise capture the next item, for good.
 */
const REST_MS = 1000;

/**
 * A camera's shutter, showing the seconds left while a countdown runs, when a press calls it off. Off
 * while no phone has a valence, as the room would save nothing. It reads the stream itself, so a
 * batch re-renders only this.
 */
function Shutter({
  seconds,
  streams,
  disabled,
  onPress,
}: {
  seconds: number | null;
  streams: Streams;
  disabled: boolean;
  onPress: () => void;
}) {
  const answered = usePhones(streams).some(({ v }) => v !== null);
  const label = seconds === null ? "Capture" : "Cancel capture";
  return (
    <button
      aria-label={label}
      className="group size-16 rounded-full border-4 border-foreground p-1 transition-opacity outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40"
      data-testid="shutter"
      disabled={disabled || (seconds === null && !answered)}
      onClick={onPress}
      title={answered ? label : "No phone has a valence to capture yet"}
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
 * The emcee's bottom bar, in thumb's reach: the box to add or edit items in, then the timer,
 * the shutter, and where new items go. Both picks last the tab's session.
 */
export function CaptureBar({
  captureMs,
  captures,
  canCapture,
  connected,
  act,
  onAdd,
  editing,
  onEdited,
  streams,
}: {
  captureMs: number | null;
  /** How many items are saved. */
  captures: number;
  /** Whether there's an item to capture. */
  canCapture: boolean;
  connected: boolean;
  act: (action: CaptureAction) => Promise<void>;
  onAdd: (texts: Array<string>, place: Place) => void;
  /** The item being edited, if any. */
  editing: Item | undefined;
  /** Its new text, or null for no change. */
  onEdited: (text: string | null) => void;
  streams: Streams;
}) {
  const [delay, setDelay] = useSessionState<Delay>(
    "valence-statements:timer",
    parseOneOf(DELAYS),
    "0",
  );
  const [place, setPlace] = useSessionState<Place>(
    "valence-statements:place",
    parseOneOf(PLACES),
    "front",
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
      <Composer
        connected={connected}
        editing={editing}
        onAdd={(texts) => onAdd(texts, place)}
        onEdited={onEdited}
      />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <CycleButton
          aria-label="Timer"
          className="h-11 rounded-full"
          onValueChange={setDelay}
          options={DELAY_OPTIONS}
          value={delay}
        />
        <Shutter
          disabled={!connected || !canCapture || sending || resting}
          onPress={press}
          seconds={seconds}
          streams={streams}
        />
        <CycleButton
          aria-label="Where new statements go"
          className="h-11 rounded-full"
          onValueChange={setPlace}
          options={PLACE_OPTIONS}
          value={place}
        />
      </div>
    </div>
  );
}
