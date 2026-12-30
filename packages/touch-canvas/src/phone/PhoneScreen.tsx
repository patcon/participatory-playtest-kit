import type { ReactNode } from "react";
import type { RoomStatus } from "@workspace/room/client";
import { PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { useWakeLock } from "@workspace/ui/hooks/effects/use-wake-lock";

/**
 * A phone's screen: its canvas, `children`, filling all of it, with the header floating over it.
 * `--canvas-header` is the header's height, for what must stay clear of it. It stays awake unless it only looks on (`readOnly`).
 */
export function PhoneScreen({
  status,
  readOnly = false,
  children,
}: {
  status: RoomStatus;
  readOnly?: boolean;
  children: ReactNode;
}) {
  useWakeLock(!readOnly);
  return (
    <div className="relative isolate flex size-full min-h-64 flex-col overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0 [--canvas-header:3rem]">{children}</div>
      <PhoneHeader overlaid readOnly={readOnly} status={status} />
    </div>
  );
}
