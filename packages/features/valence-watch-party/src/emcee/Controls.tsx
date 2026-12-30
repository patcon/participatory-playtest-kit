import type { ChannelsOf } from "@workspace/room";
import type { StreamStore } from "@workspace/room/client";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CycleButton } from "@workspace/ui/components/cycle-button";
import { SliderField } from "@workspace/ui/components/slider-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { ValenceCursorFields } from "@workspace/valence-canvas/parts";
import { AxisLabelsField } from "@workspace/valence/parts";
import { SPEEDS, THRESHOLD } from "../feature.ts";
import type { EmceeAction, HostView, ValenceWatchPartyTypes } from "../feature.ts";
import { PlaybackControl } from "../PlaybackControl.tsx";
import { TouchBar } from "../TouchBar.tsx";
import { useTouching } from "../useTouching.ts";
import { JumpButton } from "./JumpButton.tsx";
import { VideoField } from "./VideoField.tsx";

const SPEED_OPTIONS = SPEEDS.map((speed) => ({ label: `×${speed}`, value: String(speed) }));

const percent = (value: number) => `${value}%`;

interface ControlsProps {
  view: HostView;
  streams: StreamStore<ChannelsOf<ValenceWatchPartyTypes>>;
  disabled: boolean;
  act: (action: EmceeAction) => void;
}

/** What the emcee reaches for while the video plays. */
export function QuickControls({ view, streams, disabled, act }: ControlsProps) {
  const touching = useTouching(streams);
  const jump = (seconds: number) => act({ type: "jump", seconds });
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <PlaybackControl
          className="w-full"
          disabled={disabled}
          onChange={(override) => act({ type: "override", override })}
          override={view.override}
        />
        <div className="flex gap-2">
          <JumpButton direction={-1} disabled={disabled} onJump={jump} />
          <JumpButton direction={1} disabled={disabled} onJump={jump} />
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
            onValueChange={(value) => {
              const speed = SPEEDS.find((one) => String(one) === value);
              if (speed) {
                act({ type: "speed", speed });
              }
            }}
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

/** Every setting: the video, `QuickControls`, and everyone's cursors. */
export function AllControls({ view, streams, disabled, act }: ControlsProps) {
  return (
    <div className="flex flex-col gap-6 text-sm">
      <VideoField
        disabled={disabled}
        onChange={(videoId) => act({ type: "video", videoId })}
        videoId={view.videoId}
      />
      <QuickControls act={act} disabled={disabled} streams={streams} view={view} />
      <ValenceCursorFields
        cursors={view.cursors}
        onChange={(cursors) => act({ type: "cursors", cursors })}
      />
    </div>
  );
}
