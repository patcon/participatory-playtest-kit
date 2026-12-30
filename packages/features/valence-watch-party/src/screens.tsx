import { useState } from "react";
import type { StreamStore } from "@workspace/room/client";
import type { ChannelsOf } from "@workspace/room";
import { useParticipantId, useRoom, useStream } from "@workspace/room/react";
import type { CursorSettings } from "@workspace/touch-canvas";
import { PhoneScreen } from "@workspace/touch-canvas/react";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import type { QrPlacement } from "@workspace/ui/lib/floating-qr";
import { AGREEMENT } from "@workspace/valence-canvas/feature";
import { CornerCanvas, useCornerTouch } from "@workspace/valence-canvas/parts";
import { AllControls, QuickControls } from "./emcee/Controls.tsx";
import { LEVELS, valenceWatchParty } from "./feature.ts";
import type { EmceeAction, HostView, OverrideAction, ValenceWatchPartyTypes } from "./feature.ts";
import { Stage } from "./front/Stage.tsx";
import { Strip } from "./front/Strip.tsx";
import { isEnough, shouldPlay } from "./gate.ts";
import { useGate } from "./hooks/effects/useGate.ts";
import { usePlayer } from "./hooks/effects/usePlayer.ts";
import { PlaybackControl } from "./PlaybackControl.tsx";
import type { PlayerReport } from "./player/report.ts";
import { useTouching } from "./useTouching.ts";
import { FAILED, playerText, touchingText } from "./wording.ts";

type Streams = StreamStore<ChannelsOf<ValenceWatchPartyTypes>>;

/** On the canvas's side and above the strip, whether the canvas is beside the video or under it. */
const QR_OVER_CANVAS: QrPlacement = { left: 1, top: 0.64, size: 1 / 4 };

interface FrontScreenProps {
  view: HostView;
  streams: Streams;
  /** False until the room answers. */
  connected: boolean;
  act: (action: OverrideAction) => void;
}

/** The front with its player, which plays while enough people touch, or as the override says. */
function LiveScreen({
  view,
  streams,
  connected,
  act,
  storageKey,
  onReport,
}: FrontScreenProps & { storageKey: string; onReport: (report: PlayerReport) => void }) {
  const { videoId, thresholdPercent, override, jumped, here } = view;
  const touching = useTouching(streams);
  const gate = useGate(isEnough(touching, here, thresholdPercent));
  const wanted = { videoId, jumped, playing: shouldPlay(gate, override) };
  const { host, report, start } = usePlayer(wanted, storageKey, onReport);
  return (
    <Stage
      canvas={<CornerCanvas labels={AGREEMENT} settings={view.cursors} streams={streams} />}
      canvasShown={view.canvasOnFront}
      strip={
        <Strip
          control={
            <PlaybackControl
              disabled={!connected}
              onChange={(next) => {
                act({ type: "override", override: next });
                // This click is what a blocked player was waiting for.
                if (next !== "pause") {
                  start();
                }
              }}
              override={override}
            />
          }
          touching={touchingText(touching, here, thresholdPercent)}
        >
          {report.status === "blocked" && (
            <Button className="h-10" onClick={start}>
              Start video
            </Button>
          )}
          {report.status === "failed" && (
            <p className="text-destructive" role="alert">
              {FAILED}
            </p>
          )}
        </Strip>
      }
      video={<div className="absolute inset-0" ref={host} />}
    />
  );
}

/** The front without a player, for the emcee's preview: a still of the video in its place. */
function StillScreen({ view, streams, connected, act }: FrontScreenProps) {
  const touching = useTouching(streams);
  return (
    <Stage
      canvas={<CornerCanvas labels={AGREEMENT} settings={view.cursors} streams={streams} />}
      canvasShown={view.canvasOnFront}
      strip={
        <Strip
          control={
            <PlaybackControl
              disabled={!connected}
              onChange={(override) => act({ type: "override", override })}
              override={view.override}
            />
          }
          touching={touchingText(touching, view.here, view.thresholdPercent)}
        />
      }
      video={
        <img
          alt="A still of the video"
          className="absolute inset-0 size-full object-contain"
          src={`https://i.ytimg.com/vi/${view.videoId}/hqdefault.jpg`}
        />
      }
    />
  );
}

/** /front: the video, and the canvas with everyone's cursors. `preview`, for the emcee's, plays nothing. */
export function Front({ uuid, preview = false }: { uuid: string; preview?: boolean }) {
  const { status, streams, view, act, sample } = useRoom(valenceWatchParty, uuid, "front");
  const screen = view && {
    view,
    streams,
    connected: status === "open",
    act: (action: OverrideAction) => void act(action),
  };
  return (
    <div className="grid min-h-96 place-self-stretch">
      <FrontLayout
        qrPlacement={QR_OVER_CANVAS}
        status={status}
        storageKey={`valence-watch-party.front-qr.${uuid}`}
      >
        {screen &&
          (preview ? (
            <StillScreen {...screen} />
          ) : (
            <LiveScreen
              {...screen}
              onReport={(report) => sample("player", report)}
              storageKey={`valence-watch-party.watched.${uuid}`}
            />
          ))}
      </FrontLayout>
    </div>
  );
}

/** /participate: this phone's finger on the canvas. `pid` says who it is; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const me = useParticipantId("participate", pid);
  return <Participant key={me} pid={me} uuid={uuid} />;
}

/** Everyone else's cursors, if the emcee has phones show them. */
function shared(streams: Streams, { cursorsOnPhones }: CursorSettings): Streams | undefined {
  return cursorsOnPhones ? streams : undefined;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { status, samples, streams, view } = useRoom(valenceWatchParty, uuid, "participant", pid);
  const { mine, onTouch } = useCornerTouch(pid, LEVELS, samples);
  return (
    <PhoneScreen status={status}>
      {view && (
        <CornerCanvas
          labels={AGREEMENT}
          mine={mine}
          onTouch={onTouch}
          settings={view.cursors}
          streams={shared(streams, view.cursors)}
        />
      )}
    </PhoneScreen>
  );
}

/** A phone's screen, only looking on: not counted, so it joins as the front does. */
function Observer({ uuid }: { uuid: string }) {
  const { status, streams, view } = useRoom(valenceWatchParty, uuid, "front");
  return (
    <PhoneScreen readOnly status={status}>
      {view && (
        <CornerCanvas
          labels={AGREEMENT}
          settings={view.cursors}
          streams={shared(streams, view.cursors)}
        />
      )}
    </PhoneScreen>
  );
}

/** The emcee's look at a phone, only looking on or taking part as their own participant, or at the front. */
function Preview({ uuid, pid }: { uuid: string; pid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front preview uuid={uuid} />
      ) : mode === "participate" ? (
        <Participate pid={pid} uuid={uuid} />
      ) : (
        <Observer uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

/** How many are touching, and what each front's player is doing. */
function Now({ view, streams }: { view: HostView; streams: Streams }) {
  const touching = useTouching(streams);
  const players = [...useStream(streams, "player")];
  return (
    <div className="flex flex-col gap-1">
      <p className="text-2xl font-semibold tabular-nums" data-testid="touching">
        {touchingText(touching, view.here, view.thresholdPercent)}
      </p>
      <div className="text-muted-foreground tabular-nums" data-testid="player">
        {players.length === 0 && <p>No front screen is open</p>}
        {players.map(([front, report]) => (
          <p key={front}>{playerText(report, view.videoId)}</p>
        ))}
      </div>
    </div>
  );
}

/** The emcee's phone: what the room and the video are doing, and the quick controls, with every setting in the tools drawer. */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, streams, view, act } = useRoom(valenceWatchParty, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const controls = view && {
    view,
    disabled: status !== "open",
    act: (action: EmceeAction) => void act(action),
  };
  return (
    <EmceeLayout
      actions={<Preview pid={pid} uuid={uuid} />}
      status={status}
      title="Emcee"
      tools={[
        {
          id: "settings",
          label: "Settings",
          content: controls ? <AllControls {...controls} /> : <Spinner />,
        },
      ]}
    >
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        {controls ? (
          <>
            <Now streams={streams} view={controls.view} />
            <QuickControls {...controls} />
          </>
        ) : (
          <Spinner className="self-center" />
        )}
      </main>
    </EmceeLayout>
  );
}
