import type { KeyboardEvent, PointerEvent } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { MicIcon, MicOffIcon } from "lucide-react";
import { useDictation } from "../hooks/effects/useDictation.ts";
import type { DictationState } from "./dictation.ts";

const LABELS: Record<DictationState, { label: string; title: string }> = {
  unsupported: {
    label: "No dictation",
    title: "This browser can't turn speech into text. Type the statement instead.",
  },
  idle: { label: "Enable mic", title: "Ask for the microphone, to speak statements." },
  requesting: { label: "Allow mic…", title: "Waiting for you to allow the microphone." },
  ready: { label: "Hold to speak", title: "Hold while you say a statement; let go to add it." },
  recording: { label: "Let go to add", title: "Listening. Let go to add the statement." },
  refused: {
    label: "Mic blocked",
    title: "Allow the microphone in the browser's settings, then press to try again.",
  },
};

/** A record button's red. */
const RED = "bg-red-600 text-white hover:bg-red-700";

/**
 * Speaks an item: held, by pointer or by Space or Enter, it listens, and let go it hands over
 * what it heard. The first press asks for the mic. It says so, and typing still works, when the
 * browser has no speech recognition or the mic is refused.
 */
export function HoldToSpeak({
  disabled,
  onText,
}: {
  disabled: boolean;
  onText: (text: string) => void;
}) {
  const { state, enable, start, stop } = useDictation(onText);
  const { label, title } = LABELS[state];
  const holds = state === "ready" || state === "recording";
  const press = (event: PointerEvent | KeyboardEvent) => {
    if (holds) {
      event.preventDefault();
      start();
    }
  };
  return (
    <Button
      aria-pressed={holds ? state === "recording" : undefined}
      className={`h-11 w-full touch-none rounded-full px-3 ${state === "unsupported" ? "" : RED} ${state === "recording" ? "bg-red-700 ring-4 ring-red-600/40 dark:bg-red-700" : ""}`}
      disabled={disabled || state === "unsupported" || state === "requesting"}
      onBlur={stop}
      onClick={holds ? undefined : () => void enable()}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!event.repeat && (event.key === " " || event.key === "Enter")) {
          press(event);
        }
      }}
      onKeyUp={stop}
      onPointerCancel={stop}
      onPointerDown={(event) => event.button === 0 && press(event)}
      onPointerLeave={stop}
      onPointerUp={stop}
      title={title}
      variant={state === "unsupported" ? "outline" : "default"}
    >
      {state === "unsupported" || state === "refused" ? <MicOffIcon /> : <MicIcon />}
      <span className="truncate">{label}</span>
    </Button>
  );
}
