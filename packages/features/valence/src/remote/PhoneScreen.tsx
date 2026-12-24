import { useState } from "react";
import type { RoomStatus } from "@workspace/room/client";
import { PhoneHeader } from "@workspace/ui/components/emcee-layout";
import type { Activity, Valence, ValenceSettings } from "../feature.ts";
import { isDetection } from "./lib/valence.ts";
import type { Detection } from "./lib/valence.ts";
import { ValenceRemote } from "./ValenceRemote.tsx";

/** The detection `?detection=` asks for, or flip. */
function detectionFromUrl(): Detection {
  const detection = new URLSearchParams(location.search).get("detection");
  return isDetection(detection) ? detection : "flip";
}

/**
 * The remote, in the emcee's settings, under a phone header whose QR button lets another phone
 * join. While the emcee leaves the detection to each phone, the header's picker changes how it
 * reads (`?detection=`, flip by default). `readOnly` only looks on.
 * Its caller connects it to a room.
 */
export function PhoneScreen({
  status,
  settings,
  onValence,
  onActivity,
  readOnly = false,
}: {
  status: RoomStatus;
  /** Undefined until the room's first view. */
  settings: ValenceSettings | undefined;
  onValence: (v: Valence) => void;
  onActivity?: (activity: Activity) => void;
  readOnly?: boolean;
}) {
  const [own, setOwn] = useState(detectionFromUrl);
  const central = settings?.detection ?? null;
  return (
    <div className="relative isolate flex size-full min-h-64 flex-col overflow-hidden bg-background text-foreground">
      <ValenceRemote
        axisLabels={settings?.axisLabels ?? null}
        detection={central ?? own}
        levels={settings?.levels}
        tintWhenIdle={settings?.tintWhenIdle ?? false}
        onActivity={onActivity}
        header={(detectionControl) => (
          <PhoneHeader controls={detectionControl} overlaid readOnly={readOnly} status={status} />
        )}
        onPickDetection={central === null ? setOwn : undefined}
        onValence={onValence}
      />
    </div>
  );
}
