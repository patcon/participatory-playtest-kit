import { useEffect, useState } from "react";
import type { Traces } from "@workspace/valence-traces/traces";
import { REPLAY_DELAY_MS } from "../../front/replay.ts";
import { createFeed, feed, readingsOf, RING_RATE, writeFeed } from "../../front/traceFeed.ts";
import type { Streams } from "../usePhones.ts";

/**
 * The front's ring of every phone's recent valence, written `RING_RATE` times a second from the
 * streams, a beat behind as the bars are (at once with reduced motion), by one timer outside React
 * from when the front mounts, so traces shown later already reach back. A late tick writes every
 * sample it missed, each at its own time.
 */
export function useTraceFeed(streams: Streams): Traces {
  const [f] = useState(() =>
    createFeed(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : REPLAY_DELAY_MS),
  );
  useEffect(() => {
    const take = () => feed(f, readingsOf(streams.getSnapshot()), performance.now());
    take();
    const unsubscribe = streams.subscribe(take);
    const start = performance.now();
    let written = 0;
    const timer = setInterval(
      () => {
        const due = Math.floor(((performance.now() - start) * RING_RATE) / 1000);
        written = Math.max(written, due - f.traces.capacity);
        while (written < due) {
          written += 1;
          writeFeed(f, start + (written * 1000) / RING_RATE);
        }
      },
      1000 / RING_RATE / 2,
    );
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [streams, f]);
  return f.traces;
}
