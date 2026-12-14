import { useEffect, useSyncExternalStore } from "react";
import type { RoomStatus } from "@workspace/room/client";
import { Badge } from "@workspace/ui/components/badge";
import type { ArrivalView } from "../../shared/arrivals.ts";
import { ActivityCard } from "./ActivityCard.tsx";
import { ArrivalCanvas, fillOf } from "./ArrivalCanvas.tsx";
import { unlockAudio } from "./audio.ts";
import { StartScreen } from "./StartScreen.tsx";
import { useArrivalSound } from "./useArrivalSound.ts";
import { usePlayback } from "./usePlayback.ts";
import { useWakeLock } from "./useWakeLock.ts";

interface ArrivalFlowProps {
  view: ArrivalView | undefined;
  status: RoomStatus;
  ready?: () => Promise<void>;
}

/**
 * Whether this page is past Start. Kept for the page, not the view, so a view that mounts later
 * (the demo swapping devices, the emcee's preview changing mode) doesn't ask again.
 */
let pastStart = false;
const onStart = new Set<() => void>();

function start(): void {
  unlockAudio();
  pastStart = true;
  for (const listener of onStart) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  onStart.add(listener);
  return () => onStart.delete(listener);
}

export function ArrivalFlow({ view, status, ready }: ArrivalFlowProps) {
  const started = useSyncExternalStore(subscribe, () => pastStart);
  const wakeLock = useWakeLock(started);
  useEffect(() => {
    if (started && status === "open" && ready) {
      ready().catch((error: unknown) => {
        console.error("Ready wasn't sent; it is sent again when the room reconnects.", error);
      });
    }
  }, [started, status, ready]);

  return (
    <div className="@container relative isolate min-h-64 place-self-stretch overflow-hidden bg-background text-foreground">
      {started ? (
        view && <ArrivalScreen status={status} view={view} />
      ) : (
        <StartScreen
          instruction="Turn your sound up. Your screen will brighten, and the sound swell, as the room fills."
          onStart={start}
          startLabel="Ready for Demo"
          title="Arrivals Demo"
          warning={
            wakeLock.supported
              ? null
              : "This browser can't keep the screen awake, so tap it now and then."
          }
        />
      )}
    </div>
  );
}

function ArrivalScreen({ view, status }: { view: ArrivalView; status: RoomStatus }) {
  const { stage, count } = usePlayback(view);
  const { threshold, sound, soundBeforeJoin, visual, showNumbers } = view;
  const arrived = stage === "finale" || stage === "activity";
  useArrivalSound(sound, stage, fillOf(count, threshold, arrived), soundBeforeJoin);
  const lost = status !== "open";

  return (
    <>
      <ArrivalCanvas
        arrived={arrived}
        count={count}
        inFinale={stage === "finale"}
        showNumbers={showNumbers}
        threshold={threshold}
        visual={visual}
      />
      {stage === "activity" && <ActivityCard />}
      {lost && (
        <Badge className="absolute top-4 left-1/2 -translate-x-1/2 bg-destructive text-white">
          Reconnecting
        </Badge>
      )}
    </>
  );
}
