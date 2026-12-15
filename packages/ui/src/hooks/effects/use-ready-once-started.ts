import { useEffect } from "react";

/**
 * Sends `ready` once the participant is past Start and the room is open, and again on each
 * reconnect, so a room that forgot them (it restarted, or they left the lobby) hears it again.
 */
export function useReadyOnceStarted(
  started: boolean,
  open: boolean,
  ready: (() => Promise<void>) | undefined,
): void {
  useEffect(() => {
    if (started && open && ready) {
      ready().catch((error: unknown) => {
        console.error("Ready wasn't sent; it is sent again when the room reconnects.", error);
      });
    }
  }, [started, open, ready]);
}
