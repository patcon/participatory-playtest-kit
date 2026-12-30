import { RotateCcwIcon, RotateCwIcon } from "lucide-react";
import { CursorFields } from "@workspace/touch-canvas/react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { SliderField } from "@workspace/ui/components/slider-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { THRESHOLD } from "../feature.ts";
import type { EmceeAction, HostView } from "../feature.ts";
import { PlaybackControl } from "../PlaybackControl.tsx";
import { VideoField } from "./VideoField.tsx";

/** How far a jump goes, in seconds. */
const JUMP_S = 10;

const percent = (value: number) => `${value}%`;

interface ControlsProps {
  view: HostView;
  disabled: boolean;
  act: (action: EmceeAction) => void;
}

/** What the emcee reaches for while the video plays. */
export function QuickControls({ view, disabled, act }: ControlsProps) {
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
          <Button
            aria-label={`Back ${JUMP_S} seconds`}
            className="h-10 flex-1 tabular-nums"
            disabled={disabled}
            onClick={() => act({ type: "jump", seconds: -JUMP_S })}
            variant="outline"
          >
            <RotateCcwIcon />−{JUMP_S}s
          </Button>
          <Button
            aria-label={`Forward ${JUMP_S} seconds`}
            className="h-10 flex-1 tabular-nums"
            disabled={disabled}
            onClick={() => act({ type: "jump", seconds: JUMP_S })}
            variant="outline"
          >
            <RotateCwIcon />+{JUMP_S}s
          </Button>
        </div>
      </div>
      <SliderField
        {...THRESHOLD}
        disabled={disabled}
        format={percent}
        label="Touching needed to play"
        onChange={(thresholdPercent) => act({ type: "threshold", thresholdPercent })}
        step={1}
        value={view.thresholdPercent}
      />
      <SwitchField
        checked={view.canvasOnFront}
        label="Canvas on front"
        onChange={(canvasOnFront) => act({ type: "canvasOnFront", canvasOnFront })}
      />
    </div>
  );
}

/** Every setting: the video, `QuickControls`, and everyone's cursors. */
export function AllControls({ view, disabled, act }: ControlsProps) {
  return (
    <div className="flex flex-col gap-6 text-sm">
      <VideoField
        disabled={disabled}
        onChange={(videoId) => act({ type: "video", videoId })}
        videoId={view.videoId}
      />
      <QuickControls act={act} disabled={disabled} view={view} />
      <CursorFields
        cursors={view.cursors}
        onChange={(cursors) => act({ type: "cursors", cursors })}
      />
    </div>
  );
}
