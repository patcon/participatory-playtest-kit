import { samePlace, snapPoint } from "@workspace/touch-canvas";
import type { Touch } from "@workspace/touch-canvas";

/** What a phone sends: where its finger is. */
export interface TouchStreams {
  touch: Touch;
}

/** What one phone has to say about each touch: its place as it's sent, or nothing when that hasn't changed. */
export function createReporter(): (touch: Touch) => TouchStreams | undefined {
  let sent: Touch | undefined;
  return (at) => {
    const touch = at && snapPoint(at);
    if (sent !== undefined && samePlace(sent, touch)) {
      return undefined;
    }
    sent = touch;
    return { touch };
  };
}
