import type { ReactNode } from "react";
import { Field, FieldTitle } from "@workspace/ui/components/shadcn/field";
import { SelectField } from "@workspace/ui/components/select-field";
import { SliderField } from "@workspace/ui/components/slider-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { ValenceCursorFields } from "@workspace/valence-canvas/parts";
import { AxisLabelsField } from "@workspace/valence/parts";
import { THRESHOLD } from "../feature.ts";
import type { EmceeAction, HostView, Override } from "../feature.ts";
import { JumpButton } from "./JumpButton.tsx";
import { SPEED_OPTIONS, speedOf } from "./speeds.ts";
import { VideoField } from "./VideoField.tsx";

export interface ToolProps {
  view: HostView;
  disabled: boolean;
  act: (action: EmceeAction) => void;
}

function Fields({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 text-sm">{children}</div>;
}

/** Which video, and how it plays. */
export function VideoTool({ view, disabled, act }: ToolProps) {
  const jump = (seconds: number) => act({ type: "jump", seconds });
  return (
    <Fields>
      <VideoField
        disabled={disabled}
        onChange={(videoId) => act({ type: "video", videoId })}
        videoId={view.videoId}
      />
      <SelectField
        disabled={disabled}
        items={SPEED_OPTIONS}
        label="Speed"
        onChange={(value) => act({ type: "speed", speed: speedOf(value) })}
        value={String(view.speed)}
      />
      <SwitchField
        checked={view.captions}
        label="Captions"
        onChange={(captions) => act({ type: "captions", captions })}
      />
      <Field>
        <FieldTitle>Skip</FieldTitle>
        <div className="flex gap-2">
          <JumpButton direction={-1} disabled={disabled} onJump={jump} size="sm" />
          <JumpButton direction={1} disabled={disabled} onJump={jump} size="sm" />
        </div>
      </Field>
    </Fields>
  );
}

const TOUCH = "touch";

const PLAYBACK: Array<{ label: string; value: NonNullable<Override> | typeof TOUCH }> = [
  { label: "While enough people touch", value: TOUCH },
  { label: "Always, whoever’s touching", value: "play" },
  { label: "Never, whoever’s touching", value: "pause" },
];

/** What makes the video play. */
export function TouchTool({ view, disabled, act }: ToolProps) {
  return (
    <Fields>
      <SelectField
        disabled={disabled}
        items={PLAYBACK}
        label="Play the video"
        onChange={(value) => act({ type: "override", override: value === TOUCH ? null : value })}
        value={view.override ?? TOUCH}
      />
      <SliderField
        {...THRESHOLD}
        disabled={disabled}
        format={(value) => `${value}%`}
        label="Touching needed to play"
        onChange={(thresholdPercent) => act({ type: "threshold", thresholdPercent })}
        step={1}
        value={view.thresholdPercent}
      />
    </Fields>
  );
}

/** The canvas and its cursors, as valence canvas's own Canvas tool has them, and its corners' words. */
export function CanvasTool({ view, act }: ToolProps) {
  return (
    <Fields>
      <SwitchField
        checked={view.canvasOnFront}
        label="Canvas on front"
        onChange={(canvasOnFront) => act({ type: "canvasOnFront", canvasOnFront })}
      />
      <AxisLabelsField
        onChange={(axisLabels) => act({ type: "axisLabels", axisLabels })}
        value={view.axisLabels}
      />
      <ValenceCursorFields
        cursors={view.cursors}
        onChange={(cursors) => act({ type: "cursors", cursors })}
      />
    </Fields>
  );
}
