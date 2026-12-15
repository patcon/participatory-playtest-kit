import { useSyncExternalStore } from "react";
import type { RoomStatus } from "@workspace/room/client";
import { PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { StartScreen } from "@workspace/ui/components/start-screen";
import { useReadyOnceStarted } from "@workspace/ui/hooks/effects/use-ready-once-started";
import { useWakeLock } from "@workspace/ui/hooks/effects/use-wake-lock";
import { unlockAudio } from "@workspace/ui/lib/audio";
import { CUE_TYPES } from "../cues/cueTypes.ts";
import type { CueSense } from "../cues/cueTypes.ts";
import type { PhoneView, RoomSnapshot } from "../feature.ts";
import { observerView } from "./observerView.ts";
import { ParticipantScreen } from "./ParticipantScreen.tsx";
import { RoundNotice, roundWarning } from "./RoundNotice.tsx";

const NO_WAKE_LOCK =
  "This browser can't keep the screen awake, so it may sleep while you wait. Tap it now and then.";
const LOST_WAKE_LOCK = "Your screen may sleep while you wait. Tap it now and then.";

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

/** Everything the start screen should warn about, as one line, or null. */
function startWarning(senseNext: CueSense | null, canKeepAwake: boolean): string | null {
  const warnings = [roundWarning(senseNext), canKeepAwake ? null : NO_WAKE_LOCK].filter(
    (w) => w !== null,
  );
  return warnings.length > 0 ? warnings.join(" ") : null;
}

const PHONE =
  "relative isolate flex min-h-64 flex-col place-self-stretch overflow-hidden bg-background text-foreground";

/**
 * A phone's screen for someone only looking on: no start screen, no socket of its own, and nothing
 * to tick. It follows the room as the front sees it (`observerView`).
 */
export function ObserverPhone({
  snapshot,
  status,
}: {
  snapshot: RoomSnapshot | undefined;
  status: RoomStatus;
}) {
  const view = snapshot && observerView(snapshot);
  return (
    <div className={PHONE}>
      <ParticipantScreen
        note={null}
        notice={view && <RoundNotice sense={CUE_TYPES[view.nextCue].sense} />}
        showFoundCount={view?.showFoundCount ?? false}
        view={view?.me}
      />
      <PhoneHeader overlaid readOnly status={status} />
    </div>
  );
}

interface PhoneFlowProps {
  view: PhoneView | undefined;
  status: RoomStatus;
  ready?: () => Promise<void>;
  found?: (found: boolean) => void;
}

/**
 * A participant's phone: the start screen (whose tap unlocks audio and keeps the screen awake),
 * then whatever the room says, under a floating header with the QR invite and the connection dot. Only past Start does it tell the room it's ready to be matched.
 */
export function PhoneFlow({ view, status, ready, found }: PhoneFlowProps) {
  const started = useSyncExternalStore(subscribe, () => pastStart);
  const wakeLock = useWakeLock(started);
  useReadyOnceStarted(started, status === "open", ready);
  const senseNext = view ? CUE_TYPES[view.nextCue].sense : null;

  return (
    <div className={PHONE}>
      {started ? (
        <ParticipantScreen
          note={wakeLock.supported && !wakeLock.acquired ? LOST_WAKE_LOCK : null}
          notice={<RoundNotice sense={senseNext} />}
          onFound={(next) => found?.(next)}
          showFoundCount={view?.showFoundCount ?? false}
          view={view?.me}
        />
      ) : (
        <StartScreen
          instruction="When the round starts you'll get a cue. Find everyone with the same one."
          onStart={start}
          startLabel="Ready for Demo"
          title="Matchmaking Demo"
          warning={startWarning(senseNext, wakeLock.supported)}
        />
      )}
      <PhoneHeader overlaid status={status} />
    </div>
  );
}
