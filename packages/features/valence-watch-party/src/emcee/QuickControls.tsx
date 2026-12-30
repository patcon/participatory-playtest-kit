import type { ChannelsOf } from "@workspace/room";
import type { StreamStore } from "@workspace/room/client";
import { useStream } from "@workspace/room/react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CycleButton } from "@workspace/ui/components/cycle-button";
import { SliderField } from "@workspace/ui/components/slider-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { AxisLabelsField } from "@workspace/valence/parts";
import { THRESHOLD } from "../feature.ts";
import type { Override, ValenceWatchPartyTypes } from "../feature.ts";
import { PlayButton, TouchButton } from "../PlaybackControl.tsx";
import { TouchBar } from "../TouchBar.tsx";
import { useTouching } from "../useTouching.ts";
import { JumpButton } from "./JumpButton.tsx";
import { SPEED_OPTIONS, speedOf } from "./speeds.ts";
import type { ToolProps } from "./tools.tsx";

const percent = (value: number) => `${value}%`;

interface QuickControlsProps extends ToolProps {
  streams: StreamStore<ChannelsOf<ValenceWatchPartyTypes>>;
}

/** What the emcee reaches for while the video plays, large and quick to press. The tools have each again as a plain field. */
export function QuickControls({ view, streams, disabled, act }: QuickControlsProps) {
  const touching = useTouching(streams);
  const playing = [...useStream(streams, "player").values()].some(
    ({ status, videoId }) =>
      videoId === view.videoId && (status === "playing" || status === "buffering"),
  );
  const jump = (seconds: number) => act({ type: "jump", seconds });
  const playback = {
    override: view.override,
    disabled,
    onChange: (override: Override) => act({ type: "override", override }),
  };
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div aria-label="Playback" className="flex gap-2" role="group">
          <JumpButton direction={-1} disabled={disabled} onJump={jump} />
          <PlayButton {...playback} playing={playing} />
          <JumpButton direction={1} disabled={disabled} onJump={jump} />
        </div>
        <div className="flex gap-2">
          <TouchButton {...playback} />
          <Button
            aria-label="Captions"
            aria-pressed={view.captions}
            className="h-10 px-4"
            disabled={disabled}
            onClick={() => act({ type: "captions", captions: !view.captions })}
            title="Captions"
            variant={view.captions ? "default" : "outline"}
          >
            CC
          </Button>
          <CycleButton
            aria-label="Speed"
            className="h-10 tabular-nums"
            onValueChange={(value) => act({ type: "speed", speed: speedOf(value) })}
            options={SPEED_OPTIONS}
            value={String(view.speed)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <TouchBar here={view.here} thresholdPercent={view.thresholdPercent} touching={touching} />
        <SliderField
          {...THRESHOLD}
          disabled={disabled}
          format={percent}
          label="Touching needed to play"
          onChange={(thresholdPercent) => act({ type: "threshold", thresholdPercent })}
          step={1}
          value={view.thresholdPercent}
        />
      </div>
      <SwitchField
        checked={view.canvasOnFront}
        label="Canvas on front"
        onChange={(canvasOnFront) => act({ type: "canvasOnFront", canvasOnFront })}
      />
      <AxisLabelsField
        onChange={(axisLabels) => act({ type: "axisLabels", axisLabels })}
        value={view.axisLabels}
      />
    </div>
  );
}
