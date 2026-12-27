import { useParticipantId, useRoom } from "@workspace/room/react";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { DEFAULT_SETTINGS } from "@workspace/valence/feature";
import { EmceeScreen, FrontScreen, Roster } from "@workspace/valence/parts";
import { TouchCanvas } from "./canvas/TouchCanvas.tsx";
import { CanvasTool } from "./emcee/CanvasTool.tsx";
import { valenceCanvas } from "./feature.ts";
import type { ParticipantView } from "./feature.ts";
import { useTouchReports } from "./hooks/effects/useTouchReports.ts";
import { PhoneScreen } from "./phone/PhoneScreen.tsx";
import { valenceStreams } from "./streams.ts";

/**
 * /front: the canvas with everyone's cursors, or, as the emcee picks, one of valence's displays.
 * The emcee's preview passes `silent` and `unlock`, as valence's does.
 */
export function Front({
  uuid,
  silent,
  unlock,
}: {
  uuid: string;
  silent?: boolean;
  unlock?: () => void;
}) {
  const { status, streams, view, act } = useRoom(valenceCanvas, uuid, "front");
  // Made here, not in `stage`, which runs again as the room's mean moves.
  const canvas = view && (
    <TouchCanvas labels={view.valence.axisLabels} settings={view.canvas} streams={streams} />
  );
  return (
    <FrontScreen
      act={act}
      qrKey={`valence-canvas.front-qr.${uuid}`}
      silent={silent}
      stage={
        // Until the first view, as the canvas is what the front starts on.
        (view?.canvas.onFront ?? true)
          ? (controls) => (
              <div className="@container relative size-full">
                {canvas}
                {/* The corner without a word. */}
                <div className="absolute top-4 left-4">{controls}</div>
              </div>
            )
          : undefined
      }
      status={status}
      streams={valenceStreams(streams)}
      unlock={unlock}
      view={view?.valence}
    />
  );
}

/** /participate: this phone's finger on the canvas. `pid` says who it is; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const me = useParticipantId("participate", pid);
  return <Participant key={me} pid={me} uuid={uuid} />;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { status, samples, streams, view } = useRoom(valenceCanvas, uuid, "participant", pid);
  const onTouch = useTouchReports(samples, view?.levels ?? DEFAULT_SETTINGS.levels);
  return <PhoneScreen me={pid} onTouch={onTouch} status={status} streams={streams} view={view} />;
}

/** A phone's canvas, only looking on: not counted, so it joins as the front does. */
function Observer({ uuid, view }: { uuid: string; view: ParticipantView | undefined }) {
  const { status, streams } = useRoom(valenceCanvas, uuid, "front");
  return <PhoneScreen status={status} streams={streams} view={view} />;
}

/**
 * The emcee's phone: valence's roster, preview and tools, without the phone settings a canvas
 * doesn't use, and a Canvas tool.
 */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, streams, view, act } = useRoom(valenceCanvas, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const settings = view?.valence.settings;
  return (
    <EmceeScreen
      act={act}
      phoneSettings={["levels", "axisLabels"]}
      preview={(unlock) => ({
        front: <Front silent unlock={unlock} uuid={uuid} />,
        observe: (
          <Observer uuid={uuid} view={view && { ...view.valence.settings, canvas: view.canvas }} />
        ),
        participate: <Participate pid={pid} uuid={uuid} />,
      })}
      status={status}
      streams={valenceStreams(streams)}
      tools={[
        {
          id: "canvas",
          label: "Canvas",
          content: view ? (
            <CanvasTool
              onChange={(canvas) => void act({ type: "canvas", canvas })}
              settings={view.canvas}
            />
          ) : (
            <Spinner />
          ),
        },
      ]}
      view={view?.valence}
    >
      <main className="flex min-h-0 flex-1 flex-col p-4">
        <Roster axisLabels={settings?.axisLabels ?? null} streams={valenceStreams(streams)} />
      </main>
    </EmceeScreen>
  );
}
