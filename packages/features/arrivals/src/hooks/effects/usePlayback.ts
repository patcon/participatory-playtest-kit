import { useEffect, useState } from "react";
import { climbAt, finaleEnd } from "../../participant/finale.ts";
import type { Climb, Playback } from "../../participant/finale.ts";
import type { ArrivalView } from "../../feature.ts";

/**
 * How often the climb ticks: about a frame. A plain timer rather than `requestAnimationFrame`, which
 * stops altogether in a background tab, so a hidden `/front` would never reach the finale and fade.
 * Background tabs only slow timers down.
 */
const TICK_MS = 16;

/**
 * `finale` says which finale it's for. A new climb object starts the effect below, and React Compiler
 * reuses the last object when its values are the same, as two climbs from 19 to 20 would be.
 */
type PendingClimb = Omit<Climb, "startedAtMs"> & { finale: number };

interface Clock {
  climb: PendingClimb;
  startedAtMs: number;
  nowMs: number;
}

interface Seen {
  finales: number | null;
  lastArriving: number;
}

export function usePlayback(view: ArrivalView): Playback {
  const [seen, setSeen] = useState<Seen>({ finales: null, lastArriving: 0 });
  const [climb, setClimb] = useState<PendingClimb | null>(null);
  const [clock, setClock] = useState<Clock | null>(null);

  const lastArriving = view.phase === "arriving" ? view.count : 0;
  if (view.finales !== seen.finales || lastArriving !== seen.lastArriving) {
    if (seen.finales !== null && view.finales !== seen.finales) {
      setClimb({ finale: view.finales, from: seen.lastArriving, to: view.threshold });
    }
    setSeen({ finales: view.finales, lastArriving });
  }

  useEffect(() => {
    if (!climb) {
      return;
    }
    const started = { ...climb, startedAtMs: performance.now() };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const t = performance.now();
      setClock({ climb, nowMs: t, startedAtMs: started.startedAtMs });
      const { stage } = climbAt(started, t);
      if (stage === "climb") {
        timer = setTimeout(tick, TICK_MS);
      } else if (stage === "finale") {
        timer = setTimeout(tick, finaleEnd(started) - t);
      }
    };
    tick();
    return () => {
      clearTimeout(timer);
    };
  }, [climb]);

  return playbackOf(view, climb, clock);
}

function playbackOf(view: ArrivalView, climb: PendingClimb | null, clock: Clock | null): Playback {
  if (view.phase === "arriving") {
    return { count: view.count, stage: "arriving" };
  }
  if (!climb) {
    return { count: view.count, stage: "activity" };
  }
  if (clock?.climb !== climb) {
    return { count: climb.from, stage: "climb" };
  }
  const at = climbAt({ ...climb, startedAtMs: clock.startedAtMs }, clock.nowMs);
  return {
    count: at.stage === "climb" ? at.count : Math.max(view.count, at.count),
    stage: at.stage,
  };
}
