import type { RoomStatus } from "@workspace/room/client";
import { PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { useWakeLock } from "@workspace/ui/hooks/effects/use-wake-lock";
import { TouchCanvas } from "../canvas/TouchCanvas.tsx";
import type { ParticipantView } from "../feature.ts";
import type { Touch } from "../report.ts";
import type { Streams } from "../streams.ts";

/** A phone's canvas under its header. Without `onTouch` it only looks on. */
export function PhoneScreen({
  status,
  streams,
  view,
  me,
  onTouch,
}: {
  status: RoomStatus;
  streams: Streams;
  /** Undefined until the room's first view. */
  view: ParticipantView | undefined;
  me?: string;
  onTouch?: (touch: Touch) => void;
}) {
  useWakeLock(onTouch !== undefined);
  return (
    <div className="relative isolate flex size-full min-h-64 flex-col overflow-hidden bg-background text-foreground">
      <PhoneHeader readOnly={!onTouch} status={status} />
      <div className="relative min-h-0 flex-1">
        {view && (
          <TouchCanvas
            labels={view.axisLabels}
            me={me}
            onTouch={onTouch}
            settings={view.canvas}
            streams={view.canvas.cursorsOnPhones ? streams : undefined}
          />
        )}
      </div>
    </div>
  );
}
