import { useEffect, useState } from "react";
import type { RoomStatus } from "room/client";
import { Badge } from "@workspace/ui/components/badge";
import type { ArrivalView } from "../../shared/arrivals.ts";
import { ActivityCard } from "./ActivityCard.tsx";
import { ArrivalCanvas, fillOf } from "./ArrivalCanvas.tsx";
import { unlockAudio } from "./audio.ts";
import { StartScreen } from "./StartScreen.tsx";
import { useArrivalSound } from "./useArrivalSound.ts";
import { usePlayback } from "./usePlayback.ts";
import { useWakeLock } from "./useWakeLock.ts";

/**
 * The room's settings until its first view arrives: no threshold yet, so the canvas is empty, and
 * silent until the room says otherwise, so a phone never starts out loud.
 */
const BEFORE_FIRST_VIEW: Pick<
  ArrivalView,
  "threshold" | "sound" | "soundBeforeJoin" | "visual" | "showNumbers"
> = {
  showNumbers: true,
  sound: "deepNote",
  soundBeforeJoin: false,
  threshold: 0,
  visual: "darkToLight",
};

interface ArrivalFlowProps {
  /** The room's last view; undefined until the first. */
  view: ArrivalView | undefined;
  status: RoomStatus;
  /** Counts this screen in, sent once it's started and again on every reconnect. None on the front. */
  ready?: () => Promise<void>;
}

/**
 * The start screen, then the canvas: what `/participate` and `/front` both show. The tap unlocks
 * audio and keeps the screen awake; with `ready`, it also tells the room to count this one in. The
 * start screen and the activity follow the page's theme; the canvas paints its own colours. Fills
 * what holds it.
 */
export function ArrivalFlow({ view, status, ready }: ArrivalFlowProps) {
  const [started, setStarted] = useState(false);
  const wakeLock = useWakeLock(started);
  // Again on every reconnect, so a room that restarted, or dropped this phone, still counts it.
  useEffect(() => {
    if (started && status === "open" && ready) {
      ready().catch(() => undefined); // the socket closed under it: the next open sends it again
    }
  }, [started, status, ready]);

  return (
    <div className="@container relative isolate min-h-64 place-self-stretch overflow-hidden bg-background text-foreground">
      {started ? (
        <ArrivalScreen status={status} view={view} />
      ) : (
        <StartScreen
          instruction="Turn your sound up. Your screen will brighten, and the sound swell, as the room fills."
          onStart={() => {
            unlockAudio();
            setStarted(true);
          }}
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

/** The canvas, or the activity over it, with a badge only once the connection drops. */
function ArrivalScreen({ view, status }: { view: ArrivalView | undefined; status: RoomStatus }) {
  const { stage, count } = usePlayback(view);
  const { threshold, sound, soundBeforeJoin, visual, showNumbers } = view ?? BEFORE_FIRST_VIEW;
  const arrived = stage === "finale" || stage === "activity";
  useArrivalSound(sound, stage, fillOf(count, threshold, arrived), soundBeforeJoin);
  // A view, but no open socket: it was open, and dropped. Before the first view it's still connecting.
  const lost = view !== undefined && status !== "open";

  return (
    <>
      {/* Still there under the activity, so the activity fades in over the full screen. */}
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
