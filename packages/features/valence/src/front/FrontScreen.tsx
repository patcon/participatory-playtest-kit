import { lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";
import type { RoomStatus } from "@workspace/room/client";
import { FROSTED_OUTLINE } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import { DIALOG_BOX } from "@workspace/ui/components/shadcn/dialog";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { Volume2Icon } from "lucide-react";
import type { FrontAction, FrontView } from "../feature.ts";
import { useTraceFeed } from "../hooks/effects/useTraceFeed.ts";
import { usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { useRoomAudio } from "../hooks/useRoomAudio.ts";
import type { AxisLabels } from "../remote/lib/axisLabels.ts";
import { formatValence } from "../remote/lib/valenceColor.ts";
import { Neighbourhoods } from "./Neighbourhoods.tsx";
import { PhoneBars } from "./PhoneBars.tsx";
import { phoneSummary } from "./phoneSummary.ts";
import type { PhoneSummary } from "./phoneSummary.ts";
import { SoundToggle } from "./SoundToggle.tsx";

/** The trace visualiser, with three.js, downloaded only when a front first shows traces. */
const Traces = lazy(() => import("./Traces.tsx").then(({ Traces }) => ({ default: Traces })));

/** How many phones there are, and their mean valence while any has one. */
function Heading({ summary }: { summary: PhoneSummary }) {
  return (
    <div className="flex items-baseline justify-between text-2xl font-semibold">
      <span>{summary.phones === 1 ? "1 phone" : `${summary.phones} phones`}</span>
      {summary.mean !== null && (
        <span className="tabular-nums">{`Mean ${formatValence(summary.mean)}`}</span>
      )}
    </div>
  );
}

/** The axis's ends in the emcee's words, and its middle when they have one; −1 and +1 without. */
function AxisEnds({ labels }: { labels: AxisLabels | null }) {
  return (
    <div className="flex justify-between text-xl text-muted-foreground">
      <span>{labels?.negative ?? "−1"}</span>
      {labels?.neutral !== undefined && <span>{labels.neutral}</span>}
      <span>{labels?.positive ?? "+1"}</span>
    </div>
  );
}

/**
 * Every phone, live, with no names, and the room's mean: as a bar towards −1 or +1, a trace from
 * `ring`, or a dot among its neighbourhood, as the emcee picks. Traces and neighbourhoods fill the
 * whole screen under the header, with what's over them letting drags through, so trails aren't cut
 * off at a box's edge. Bars and traces have the axis's ends under the heading; neighbourhoods don't,
 * as left and right mean nothing there. `controls` sit in the bottom right: before the traces' view
 * and geometry buttons, or below the bars.
 */
function Phones({
  streams,
  view,
  ring,
  controls,
  clearTop,
}: {
  streams: Streams;
  view: FrontView | undefined;
  ring: ReturnType<typeof useTraceFeed>;
  controls: ReactNode;
  clearTop: number | undefined;
}) {
  const phones = usePhones(streams);
  const display = view?.display;
  const heading = <Heading summary={phoneSummary(phones)} />;
  const axisEnds = <AxisEnds labels={view?.axisLabels ?? null} />;
  if (display?.kind === "neighbourhoods") {
    return (
      <div className="relative size-full">
        <Neighbourhoods
          clearTop={clearTop}
          controls={controls}
          display={display}
          streams={streams}
        />
        <div className="pointer-events-none relative p-8">{heading}</div>
      </div>
    );
  }
  if (display?.kind === "traces") {
    return (
      <div className="relative size-full">
        <Suspense
          fallback={
            <div className="absolute inset-0 grid place-items-center">
              <Spinner />
            </div>
          }
        >
          <Traces
            controls={controls}
            display={display}
            inputs={view?.inputs ?? []}
            ring={ring}
            streams={streams}
          />
        </Suspense>
        <div className="pointer-events-none relative flex flex-col gap-4 p-8">
          {heading}
          {axisEnds}
        </div>
      </div>
    );
  }
  return (
    <div className="@container flex size-full flex-col gap-4 p-8">
      {heading}
      {axisEnds}
      <PhoneBars phones={phones} />
      <div className="flex justify-end">{controls}</div>
    </div>
  );
}

/** While the emcee plays the sound on the front and the browser holds it, a button to turn it on. */
function TurnSoundOn({ here, running, unlock }: ReturnType<typeof useRoomAudio>) {
  if (!here || running) {
    return null;
  }
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-8 z-10 flex justify-center">
      <Button
        className={`${FROSTED_OUTLINE} shadow-md`}
        onClick={unlock}
        size="lg"
        variant="outline"
      >
        <Volume2Icon />
        Turn sound on
      </Button>
    </div>
  );
}

/**
 * The room's shared screen: every phone's bar or trace and the mean, under a header whose QR button
 * lets people join, and the emcee's sound while it plays on the front. A sound button in the bottom
 * right starts and stops the emcee's sound wherever it plays, and held, picks the sound and its options. It keeps every phone's recent valence
 * from when it opens, so traces reach back as soon as the emcee shows them. `silent`, as in the
 * emcee's preview, never plays; there `unlock` starts the emcee's own audio from the toggle's tap.
 * Its caller connects it to a room. `stage` draws a display of the caller's own instead of the
 * emcee's pick, placing the sound button it's given. `children` go over whichever display shows;
 * `clearTop` is how many px at the top they cover, which neighbourhoods' dots keep out of.
 */
export function FrontScreen({
  status,
  streams,
  view,
  act,
  qrKey,
  silent = false,
  unlock,
  clearTop,
  stage,
  children,
}: {
  status: RoomStatus;
  streams: Streams;
  /** Undefined until the room's first view. */
  view: FrontView | undefined;
  act: (action: FrontAction) => Promise<void>;
  /** Where the QR code's state is kept for the tab's session. */
  qrKey: string;
  silent?: boolean;
  /** Called from the sound toggle's tap, so audio playing elsewhere on this page can start. */
  unlock?: () => void;
  clearTop?: number;
  stage?: (controls: ReactNode) => ReactNode;
  children?: ReactNode;
}) {
  const ring = useTraceFeed(streams);
  const sound = useRoomAudio(streams, silent ? undefined : view?.audio, "front");
  // What the sound's options stay inside, such as the emcee's preview.
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const toggle = view && (
    <SoundToggle
      audio={view.audio}
      frame={frame}
      onChoice={(choice) => void act({ type: "choice", choice })}
      onToggle={() => {
        const playing = !view.audio.playing;
        // A tap, so this screen's audio can start, if it's the one that plays.
        if (playing && !silent) {
          sound.unlock();
        }
        if (playing) {
          unlock?.();
        }
        void act({ type: "playing", playing });
      }}
    />
  );
  return (
    <div className={`grid min-h-64 place-self-stretch ${DIALOG_BOX}`} ref={setFrame}>
      <FrontLayout status={status} storageKey={qrKey}>
        {stage ? (
          stage(toggle)
        ) : (
          <Phones clearTop={clearTop} controls={toggle} ring={ring} streams={streams} view={view} />
        )}
        {children}
        <TurnSoundOn {...sound} />
      </FrontLayout>
    </div>
  );
}
