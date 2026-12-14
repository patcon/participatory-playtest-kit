import { useEffect } from "react";
import type { RoomStatus } from "@workspace/room/client";

/** Sends `ready` once the participant is past Start and the room is open, and again on each reconnect. */
export function useReadyOnceStarted(
  started: boolean,
  status: RoomStatus,
  ready: (() => Promise<void>) | undefined,
): void {
  useEffect(() => {
    if (started && status === "open" && ready) {
      ready().catch((error: unknown) => {
        console.error("Ready wasn't sent; it is sent again when the room reconnects.", error);
      });
    }
  }, [started, status, ready]);
}
