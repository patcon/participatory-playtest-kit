import { HandIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { ButtonGroup } from "@workspace/ui/components/shadcn/button-group";
import type { Override } from "./feature.ts";

/**
 * What decides whether the video plays: touch, or the emcee. The emcee's button always says what the
 * video is doing. Taking over from touch keeps it doing that, and each press from then on changes it.
 */
export function PlaybackControl({
  className,
  override,
  playing,
  disabled,
  onChange,
}: {
  className?: string;
  override: Override;
  /** Whether a front is playing the video, for while touch decides. */
  playing: boolean;
  disabled: boolean;
  onChange: (override: Override) => void;
}) {
  const byTouch = override === null;
  const plays = byTouch ? playing : override === "play";
  const taken = plays === byTouch ? "play" : "pause";
  const title = byTouch
    ? `Keep it ${plays ? "playing" : "paused"}, whoever’s touching`
    : plays
      ? "Pause"
      : "Play";
  return (
    <ButtonGroup aria-label="Playback" className={className}>
      <Button
        aria-pressed={byTouch}
        className="h-10 flex-1 px-4"
        disabled={disabled}
        onClick={() => onChange(null)}
        title="Play while enough touch"
        variant={byTouch ? "default" : "outline"}
      >
        <HandIcon />
        Touch
      </Button>
      <Button
        aria-pressed={!byTouch}
        className="h-10 flex-1 px-4"
        disabled={disabled}
        onClick={() => onChange(taken)}
        title={title}
        variant={byTouch ? "outline" : "default"}
      >
        {plays ? <PlayIcon /> : <PauseIcon />}
        {plays ? "Playing" : "Paused"}
      </Button>
    </ButtonGroup>
  );
}
