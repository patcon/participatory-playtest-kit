import { HandIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import type { Override } from "./feature.ts";

interface PlaybackProps {
  override: Override;
  disabled: boolean;
  onChange: (override: Override) => void;
}

/** Has touch decide whether the video plays. Pressed while it does. */
export function TouchButton({ override, disabled, onChange }: PlaybackProps) {
  const byTouch = override === null;
  return (
    <Button
      aria-pressed={byTouch}
      className="h-10 flex-1"
      disabled={disabled}
      onClick={() => onChange(null)}
      title="Play while enough touch"
      variant={byTouch ? "default" : "outline"}
    >
      <HandIcon />
      Touch
    </Button>
  );
}

/**
 * Has the emcee decide, and always says what the video is doing. Taking over from touch keeps it
 * doing that, and each press from then on changes it. Pressed while the emcee decides.
 */
export function PlayButton({
  override,
  playing,
  disabled,
  onChange,
}: PlaybackProps & {
  /** Whether a front is playing the video, for while touch decides. */
  playing: boolean;
}) {
  const byTouch = override === null;
  const plays = byTouch ? playing : override === "play";
  const title = byTouch
    ? `Keep it ${plays ? "playing" : "paused"}, whoever’s touching`
    : plays
      ? "Pause"
      : "Play";
  return (
    <Button
      aria-pressed={!byTouch}
      className="h-10 flex-1"
      disabled={disabled}
      onClick={() => onChange(plays === byTouch ? "play" : "pause")}
      title={title}
      variant={byTouch ? "outline" : "default"}
    >
      {plays ? <PlayIcon /> : <PauseIcon />}
      {plays ? "Playing" : "Paused"}
    </Button>
  );
}
