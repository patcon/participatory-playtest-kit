import { useSyncExternalStore } from "react";
import { readStream } from "@workspace/room/client";
import type { StreamStore } from "@workspace/room/client";
import type { Touch } from "@workspace/touch-canvas";

/** How many people have a finger down now. Re-renders only when that changes, not as fingers move. */
export function useTouching<S extends { touch: Touch }>(streams: StreamStore<S>): number {
  return useSyncExternalStore(
    streams.subscribe,
    () => [...readStream(streams, "touch").values()].filter((touch) => touch !== null).length,
  );
}
