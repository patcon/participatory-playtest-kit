import type { KeyboardEvent, PointerEvent } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { MicIcon, MicOffIcon } from "lucide-react";
import type { useDictation } from "../hooks/effects/useDictation.ts";
import type { DictationState } from "./dictation.ts";

const TITLES: Record<DictationState, string> = {
  unsupported: "This browser can't turn speech into text.",
  idle: "Turn on the mic",
  requesting: "Waiting for you to allow the mic",
  ready: "Hold to speak",
  recording: "Listening: let go when you're done",
  finishing: "Writing it down",
  refused: "Mic blocked: allow it in the browser's settings, then press to try again",
};

/**
 * A record button. Held, by pointer or by Space or Enter, it listens; what it heard comes a moment
 * after it's let go. The first press asks for the mic.
 */
export function MicButton({
  dictation: { state, enable, start, stop },
  onStart,
}: {
  dictation: ReturnType<typeof useDictation>;
  onStart: () => void;
}) {
  const holds = state === "ready" || state === "recording";
  const press = (event: PointerEvent | KeyboardEvent) => {
    if (holds) {
      event.preventDefault();
      onStart();
      start();
    }
  };
  return (
    <Button
      aria-label={TITLES[state]}
      aria-pressed={holds ? state === "recording" : undefined}
      className="size-11 touch-none rounded-full bg-red-600 text-white hover:bg-red-700 aria-pressed:bg-red-700 aria-pressed:ring-4 aria-pressed:ring-red-600/40"
      disabled={state === "requesting" || state === "finishing"}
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
      size="icon"
      title={TITLES[state]}
    >
      {state === "refused" ? <MicOffIcon /> : <MicIcon />}
    </Button>
  );
}
