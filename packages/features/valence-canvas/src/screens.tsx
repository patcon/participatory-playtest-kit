import { useRef, useState } from "react";
import { useParticipantId, useRoom } from "@workspace/room/react";
import { PhoneScreen, usePacedTouch } from "@workspace/touch-canvas/react";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { DEFAULT_SETTINGS } from "@workspace/valence/feature";
import { EmceeScreen, FrontScreen, Roster } from "@workspace/valence/parts";
import { CornerCanvas } from "./CornerCanvas.tsx";
import type { Mine } from "./CornerCanvas.tsx";
import { CanvasTool } from "./emcee/CanvasTool.tsx";
import { createReporter, valenceCanvas } from "./feature.ts";
import type { ParticipantView, Touch } from "./feature.ts";
import { wordFor } from "./geometry.ts";
import type { Corner } from "./geometry.ts";
import { valenceStreams } from "./streams.ts";
import type { Streams } from "./streams.ts";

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
    <CornerCanvas labels={view.valence.axisLabels} settings={view.canvas} streams={streams} />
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

/** A phone's canvas, once the room's first view is here, with everyone's cursors if the emcee says so. */
function PhoneCanvas({
  streams,
  view,
  mine,
  onTouch,
}: {
  streams: Streams;
  view: ParticipantView | undefined;
  mine?: Mine;
  onTouch?: (touch: Touch) => void;
}) {
  return (
    view && (
      <CornerCanvas
        labels={view.axisLabels}
        mine={mine}
        onTouch={onTouch}
        settings={view.canvas}
        streams={view.canvas.cursorsOnPhones ? streams : undefined}
      />
    )
  );
}

/** /participate: this phone's finger on the canvas. `pid` says who it is; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const me = useParticipantId("participate", pid);
  return <Participant key={me} pid={me} uuid={uuid} />;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { status, samples, streams, view } = useRoom(valenceCanvas, uuid, "participant", pid);
  const [report] = useState(createReporter);
  const valence = useRef<number | null>(null);
  const [word, setWord] = useState<Corner | null>(null);
  const onTouch = usePacedTouch((touch) => {
    const levels = view?.levels ?? DEFAULT_SETTINGS.levels;
    const changes = report(touch, levels);
    if (changes.valence !== undefined) {
      valence.current = changes.valence;
    }
    setWord(wordFor(touch, valence.current, levels));
    if (Object.keys(changes).length > 0) {
      samples(changes);
    }
  });
  return (
    <PhoneScreen status={status}>
      <PhoneCanvas mine={{ pid, valence, word }} onTouch={onTouch} streams={streams} view={view} />
    </PhoneScreen>
  );
}

/** A phone's canvas, only looking on: not counted, so it joins as the front does. */
function Observer({ uuid, view }: { uuid: string; view: ParticipantView | undefined }) {
  const { status, streams } = useRoom(valenceCanvas, uuid, "front");
  return (
    <PhoneScreen readOnly status={status}>
      <PhoneCanvas streams={streams} view={view} />
    </PhoneScreen>
  );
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
