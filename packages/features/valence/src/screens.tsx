import { lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";
import { useParticipantId, useRoom } from "@workspace/room/react";
import type { RoomStatus } from "@workspace/room/client";
import { EmceeLayout, FROSTED_OUTLINE, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { useValenceAudio } from "@workspace/valence-audio";
import { Volume2Icon } from "lucide-react";
import { DEFAULT_AUDIO } from "./audio.ts";
import type { AudioScreen, AudioSettings } from "./audio.ts";
import { AudioTool } from "./emcee/AudioTool.tsx";
import { FrontTool } from "./emcee/FrontTool.tsx";
import { PhoneSettings } from "./emcee/PhoneSettings.tsx";
import { Roster } from "./emcee/Roster.tsx";
import { valence } from "./feature.ts";
import type { Activity, FrontView, Valence, ValenceSettings } from "./feature.ts";
import { Neighbourhoods } from "./front/Neighbourhoods.tsx";
import { PhoneBars } from "./front/PhoneBars.tsx";
import { SoundToggle } from "./front/SoundToggle.tsx";
import { phoneSummary } from "./front/phoneSummary.ts";
import type { PhoneSummary } from "./front/phoneSummary.ts";
import { useTraceFeed } from "./hooks/effects/useTraceFeed.ts";
import { usePhones } from "./hooks/usePhones.ts";
import type { Streams } from "./hooks/usePhones.ts";
import type { AxisLabels } from "./remote/lib/axisLabels.ts";
import { formatValence } from "./remote/lib/valenceColor.ts";
import { isDetection } from "./remote/lib/valence.ts";
import type { Detection } from "./remote/lib/valence.ts";
import { ValenceRemote } from "./remote/ValenceRemote.tsx";

/** The trace visualiser, with three.js, downloaded only when a front first shows traces. */
const Traces = lazy(() => import("./front/Traces.tsx").then(({ Traces }) => ({ default: Traces })));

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
function AxisEnds({ labels, className }: { labels: AxisLabels | null; className?: string }) {
  return (
    <div className={`flex justify-between text-muted-foreground ${className ?? ""}`}>
      <span>{labels?.negative ?? "−1"}</span>
      {labels?.neutral !== undefined && <span>{labels.neutral}</span>}
      <span>{labels?.positive ?? "+1"}</span>
    </div>
  );
}

/**
 * Every phone, live, with no names, and the room's mean: as a bar towards −1 or +1, a trace from
 * `ring`, or a dot among its neighbourhood, as the emcee picks. Traces and neighbourhoods fill the
 * whole screen under the header, the heading and the axis's ends over them and letting drags through,
 * so trails aren't cut off at a box's edge. `controls` sit in the bottom right: before the traces'
 * view and geometry buttons, or below the bars.
 */
function Phones({
  streams,
  view,
  ring,
  controls,
}: {
  streams: Streams;
  view: FrontView | undefined;
  ring: ReturnType<typeof useTraceFeed>;
  controls: ReactNode;
}) {
  const phones = usePhones(streams);
  const display = view?.display;
  const top = (
    <>
      <Heading summary={phoneSummary(phones)} />
      <AxisEnds className="text-xl" labels={view?.axisLabels ?? null} />
    </>
  );
  if (display?.kind === "neighbourhoods") {
    return (
      <div className="relative size-full">
        <Neighbourhoods controls={controls} display={display} streams={streams} />
        <div className="pointer-events-none relative flex flex-col gap-4 p-8">{top}</div>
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
        <div className="pointer-events-none relative flex flex-col gap-4 p-8">{top}</div>
      </div>
    );
  }
  return (
    <div className="@container flex size-full flex-col gap-4 p-8">
      {top}
      <PhoneBars phones={phones} />
      <div className="flex justify-end">{controls}</div>
    </div>
  );
}

/**
 * The emcee's sound on `screen`, from the room's mean valence while the emcee plays it there, or
 * none. Undefined `audio` (before the room's first view) is off.
 */
function useRoomAudio(streams: Streams, audio: AudioSettings | undefined, screen: AudioScreen) {
  const { choice, playing, on, volume } = audio ?? DEFAULT_AUDIO;
  const here = playing && on === screen;
  const { mean } = phoneSummary(usePhones(streams));
  return { here, ...useValenceAudio(choice, { valence: mean }, { playing: here, volume }) };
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
 * lets people join, and the emcee's sound while it plays on the front. A sound toggle in the bottom
 * right starts and stops the emcee's sound wherever it plays. It keeps every phone's recent valence
 * from when it opens, so traces reach back as soon as the emcee shows them. `silent`, as in the
 * emcee's preview, never plays; there `unlock` starts the emcee's own audio from the toggle's tap.
 */
export function Front({
  uuid,
  silent = false,
  unlock,
}: {
  uuid: string;
  silent?: boolean;
  /** Called from the sound toggle's tap, so audio playing elsewhere on this page can start. */
  unlock?: () => void;
}) {
  const { status, streams, view, act } = useRoom(valence, uuid, "front");
  const ring = useTraceFeed(streams);
  const sound = useRoomAudio(streams, silent ? undefined : view?.audio, "front");
  const toggle = view && (
    <SoundToggle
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
      playing={view.audio.playing}
    />
  );
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout status={status} storageKey={`valence.front-qr.${uuid}`}>
        <Phones controls={toggle} ring={ring} streams={streams} view={view} />
        <TurnSoundOn {...sound} />
      </FrontLayout>
    </div>
  );
}

/** The detection `?detection=` asks for, or flip. */
function detectionFromUrl(): Detection {
  const detection = new URLSearchParams(location.search).get("detection");
  return isDetection(detection) ? detection : "flip";
}

/**
 * The remote, in the emcee's settings, under a phone header whose QR button lets another phone
 * join. While the emcee leaves the detection to each phone, the header's picker changes how it
 * reads (`?detection=`, flip by default). `readOnly` only looks on.
 */
function Remote({
  status,
  settings,
  onValence,
  onActivity,
  readOnly = false,
}: {
  status: RoomStatus;
  /** Undefined until the room's first view. */
  settings: ValenceSettings | undefined;
  onValence: (v: Valence) => void;
  onActivity?: (activity: Activity) => void;
  readOnly?: boolean;
}) {
  const [own, setOwn] = useState(detectionFromUrl);
  const central = settings?.detection ?? null;
  return (
    <div className="relative isolate flex size-full min-h-64 flex-col overflow-hidden bg-background text-foreground">
      <ValenceRemote
        axisLabels={settings?.axisLabels ?? null}
        detection={central ?? own}
        levels={settings?.levels}
        tintWhenIdle={settings?.tintWhenIdle ?? false}
        onActivity={onActivity}
        header={(detectionControl) => (
          <PhoneHeader controls={detectionControl} overlaid readOnly={readOnly} status={status} />
        )}
        onPickDetection={central === null ? setOwn : undefined}
        onValence={onValence}
      />
    </div>
  );
}

/** /participate: this phone as a valence remote. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const { status, sample, view } = useRoom(
    valence,
    uuid,
    "participant",
    useParticipantId("participate", pid),
  );
  return (
    <Remote
      onActivity={(activity) => sample("activity", activity)}
      onValence={(v) => sample("valence", v)}
      settings={view}
      status={status}
    />
  );
}

/**
 * The remote, only looking on: it sends nothing and isn't counted, so it joins as the front does,
 * and takes the emcee's settings from the emcee.
 */
function Observer({ uuid, settings }: { uuid: string; settings: ValenceSettings | undefined }) {
  const { status } = useRoom(valence, uuid, "front");
  return <Remote onValence={() => {}} readOnly settings={settings} status={status} />;
}

/**
 * The emcee's look at a phone's remote, or at the front screen. It opens observing; participating,
 * the emcee takes part as their own participant, never as the person.
 */
function Preview({
  uuid,
  pid,
  settings,
  unlock,
}: {
  uuid: string;
  pid: string;
  settings: ValenceSettings | undefined;
  /** Starts the emcee's own audio, from a tap on the front's sound toggle. */
  unlock: () => void;
}) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front silent unlock={unlock} uuid={uuid} />
      ) : mode === "participate" ? (
        <Participate pid={pid} uuid={uuid} />
      ) : (
        <Observer settings={settings} uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

/**
 * The emcee's phone: who's here, the room's mean and every phone's valence and group, with a preview
 * of the remote and the front, a Phones tool setting the detection and axis labels for every phone,
 * a Front tool picking bars or traces and exporting the groups, and an Audio tool playing the room's
 * mood on the front or here. Played here, it plays from this page, so closing the drawer or opening
 * another tool doesn't stop it.
 */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, streams, view, act } = useRoom(valence, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const { running, unlock } = useRoomAudio(streams, view?.audio, "emcee");
  return (
    <EmceeLayout
      title="Emcee"
      actions={<Preview pid={pid} settings={view?.settings} unlock={unlock} uuid={uuid} />}
      status={status}
      tools={[
        {
          id: "phones",
          label: "Phones",
          content: view ? (
            <PhoneSettings
              onChange={(settings) => void act({ type: "configure", settings })}
              settings={view.settings}
            />
          ) : (
            <Spinner />
          ),
        },
        {
          id: "front",
          label: "Front",
          content: view ? (
            <FrontTool act={(action) => void act(action)} streams={streams} view={view} />
          ) : (
            <Spinner />
          ),
        },
        {
          id: "audio",
          label: "Audio",
          content: view ? (
            <AudioTool
              audio={view.audio}
              onChange={(audio) => void act({ type: "audio", audio })}
              sound={{ running, unlock }}
            />
          ) : (
            <Spinner />
          ),
        },
      ]}
    >
      <Roster axisLabels={view?.settings.axisLabels ?? null} streams={streams} />
    </EmceeLayout>
  );
}
