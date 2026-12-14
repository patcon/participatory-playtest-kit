import { useEffect, useState } from "react";
import { climbAt, finaleEnd } from "./finale.ts";
import type { Climb, Playback } from "./finale.ts";
import type { ArrivalView } from "../../shared/arrivals.ts";

/**
 * How often the climb ticks: about a frame. A plain timer rather than `requestAnimationFrame`, which
 * stops altogether in a background tab, so a hidden `/front` would never reach the finale and fade.
 * Background tabs only slow timers down.
 */
const TICK_MS = 16;

/**
 * A climb the room has started, before its first tick gives it a start time. `finale` (the room's
 * `finales` that started it) makes each climb its own: React Compiler caches the object built while
 * rendering by its fields, so two climbs from the same count to the same threshold would otherwise be
 * the same object, and setting the second would change nothing, leaving the phone on the first's clock.
 */
type PendingClimb = Omit<Climb, "startedAt"> & { finale: number };

/** Where the running climb's clock is: which climb, when it started, and the latest tick. */
interface Clock {
  climb: PendingClimb;
  startedAt: number;
  now: number;
}

/** What the phone has seen: the room's last `finales`, and the count it last showed on Arriving (0 once past it). */
interface Seen {
  finales: number | null;
  lastArriving: number;
}

/**
 * What this phone shows. Each time the room's `finales` goes up, the count climbs from the last one
 * this phone showed on Arriving (0 if it was already past it, as after Back onto a full room) to the
 * threshold, then the finale plays before the activity comes in. The first view only sets the
 * baseline, so a phone that joins, or reconnects, after the room moved on goes straight to the activity.
 */
export function usePlayback(view: ArrivalView | undefined): Playback {
  const [seen, setSeen] = useState<Seen>({ finales: null, lastArriving: 0 });
  const [climb, setClimb] = useState<PendingClimb | null>(null);
  const [clock, setClock] = useState<Clock | null>(null);

  // Adjusted while rendering, not in an effect, so the render that brings a new finale is already
  // climbing. From an effect, one render would show the activity first, which silenced the note and
  // then restarted it as the climb began.
  if (view) {
    const lastArriving = view.phase === "arriving" ? view.count : 0;
    if (view.finales !== seen.finales || lastArriving !== seen.lastArriving) {
      if (seen.finales !== null && view.finales !== seen.finales) {
        setClimb({ finale: view.finales, from: seen.lastArriving, to: view.threshold });
      }
      setSeen({ finales: view.finales, lastArriving });
    }
  }

  // Starts a new climb's clock, then ticks about every frame while counting up, and once more when the finale ends.
  useEffect(() => {
    if (!climb) {
      return;
    }
    const started = { ...climb, startedAt: performance.now() };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const t = performance.now();
      setClock({ climb, now: t, startedAt: started.startedAt });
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

/** What to show for `view`, given the latest climb and where its clock is. */
function playbackOf(
  view: ArrivalView | undefined,
  climb: PendingClimb | null,
  clock: Clock | null,
): Playback {
  if (!view || view.phase === "arriving") {
    return { count: view?.count ?? 0, stage: "arriving" };
  }
  if (!climb) {
    return { count: view.count, stage: "activity" };
  }
  // Until its first tick, a new climb holds at its start.
  if (clock?.climb !== climb) {
    return { count: climb.from, stage: "climb" };
  }
  const at = climbAt({ ...climb, startedAt: clock.startedAt }, clock.now);
  return {
    count: at.stage === "climb" ? at.count : Math.max(view.count, at.count),
    stage: at.stage,
  };
}
