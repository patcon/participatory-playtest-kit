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
import { CornerCanvas, useCornerTouch } from "@workspace/valence-canvas/parts";
import { QuickControls } from "./emcee/QuickControls.tsx";
import { CanvasTool, TouchTool, VideoTool } from "./emcee/tools.tsx";
import { LEVELS, valenceWatchParty } from "./feature.ts";
import type { EmceeAction, HostView, ValenceWatchPartyTypes } from "./feature.ts";
import { Playhead } from "./front/Playhead.tsx";
import { Stage } from "./front/Stage.tsx";
import { TouchMeter } from "./front/TouchMeter.tsx";
import { isEnough, shouldPlay } from "./gate.ts";
import { useGate } from "./hooks/effects/useGate.ts";
import { usePlayer } from "./hooks/effects/usePlayer.ts";
import { useVideoTitle } from "./hooks/effects/useVideoTitle.ts";
import type { PlayerReport } from "./player/report.ts";
import { PlayheadLine } from "./PlayheadLine.tsx";
import { useTouching } from "./useTouching.ts";
import { FAILED, playerNotice } from "./wording.ts";

type Streams = StreamStore<ChannelsOf<ValenceWatchPartyTypes>>;

/** On the canvas's side, whether the canvas is beside the video or under it. */
const QR_OVER_CANVAS: QrPlacement = { left: 1, top: 0.64, size: 1 / 4 };

interface FrontScreenProps {
  view: HostView;
  streams: Streams;
}

/**
 * The front with its player, which plays while enough people touch, or as the override says. The
 * player takes no mouse, so that YouTube's own buttons don't come up as one passes over.
 */
function LiveScreen({
  view,
  streams,
  storageKey,
  onReport,
}: FrontScreenProps & { storageKey: string; onReport: (report: PlayerReport) => void }) {
  const { videoId, thresholdPercent, override, jumped, captions, speed, here } = view;
  const touching = useTouching(streams);
  const gate = useGate(isEnough(touching, here, thresholdPercent));
  const wanted = { videoId, jumped, captions, speed, playing: shouldPlay(gate, override) };
  const { host, report, start } = usePlayer(wanted, storageKey, onReport);
  return (
    <Stage
      canvas={<CornerCanvas labels={view.axisLabels} settings={view.cursors} streams={streams} />}
      canvasShown={view.canvasOnFront}
      meter={<TouchMeter here={here} thresholdPercent={thresholdPercent} touching={touching} />}
      playhead={
        <Playhead report={report}>
          {report.status === "blocked" && (
            <Button onClick={start} size="sm">
              Start video
            </Button>
          )}
          {report.status === "failed" && (
            <p className="text-destructive" role="alert">
              {FAILED}
            </p>
          )}
        </Playhead>
      }
      video={<div className="pointer-events-none absolute inset-0" ref={host} />}
    />
  );
}

/** The front without a player, for the emcee's preview: a still of the video in its place, and the playhead of a real front. */
function StillScreen({ view, streams }: FrontScreenProps) {
  const touching = useTouching(streams);
  const [report] = [...useStream(streams, "player")].map(([, sent]) => sent);
  return (
    <Stage
      canvas={<CornerCanvas labels={view.axisLabels} settings={view.cursors} streams={streams} />}
      canvasShown={view.canvasOnFront}
      meter={
        <TouchMeter here={view.here} thresholdPercent={view.thresholdPercent} touching={touching} />
      }
      playhead={<Playhead report={report} />}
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
  const { status, streams, view, sample } = useRoom(valenceWatchParty, uuid, "front");
  const title = useVideoTitle(view?.videoId);
  const screen = view && { view, streams };
  return (
    <div className="grid min-h-96 place-self-stretch">
      <FrontLayout
        qrPlacement={QR_OVER_CANVAS}
        status={status}
        storageKey={`valence-watch-party.front-qr.${uuid}`}
        title={title}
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
          labels={view.axisLabels}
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
          labels={view.axisLabels}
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

/** Where one front's video is, or what's keeping it. */
function FrontPlayer({ report, videoId }: { report: PlayerReport; videoId: string }) {
  const notice = playerNotice(report, videoId);
  return (
    <>
      {notice !== null && <p>{notice}</p>}
      {report.videoId === videoId && "seconds" in report && (
        <div className="flex items-center gap-3">
          <PlayheadLine report={report} />
        </div>
      )}
    </>
  );
}

/** Where each front's video is. */
function Now({ view, streams }: { view: HostView; streams: Streams }) {
  const players = [...useStream(streams, "player")];
  return (
    <div
      className="flex flex-col gap-2 text-xs text-muted-foreground tabular-nums"
      data-testid="player"
    >
      {players.length === 0 && <p>No front screen is open</p>}
      {players.map(([front, report]) => (
        <FrontPlayer key={front} report={report} videoId={view.videoId} />
      ))}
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
          id: "video",
          label: "Video",
          content: controls ? <VideoTool {...controls} /> : <Spinner />,
        },
        {
          id: "touch",
          label: "Touch",
          content: controls ? <TouchTool {...controls} /> : <Spinner />,
        },
        {
          id: "canvas",
          label: "Canvas",
          content: controls ? <CanvasTool {...controls} /> : <Spinner />,
        },
      ]}
    >
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        {controls ? (
          <>
            <Now streams={streams} view={controls.view} />
            <QuickControls {...controls} streams={streams} />
          </>
        ) : (
          <Spinner className="self-center" />
        )}
      </main>
    </EmceeLayout>
  );
}
