import { useState } from "react";
import { useParticipantId, useRoom } from "@workspace/room/react";
import { CursorFields, PhoneScreen, usePacedTouch } from "@workspace/touch-canvas/react";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { AddPicture } from "./emcee/AddPicture.tsx";
import { PictureGrid } from "./emcee/PictureGrid.tsx";
import { createReporter, imageCanvas } from "./feature.ts";
import { PictureCanvas } from "./PictureCanvas.tsx";
import { sendPicture } from "./sendPicture.ts";

/** /front: the picture with everyone's cursors on it, and nothing else. Fills what holds it. */
export function Front({ uuid }: { uuid: string }) {
  const { status, streams, view } = useRoom(imageCanvas, uuid, "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout status={status} storageKey={`image-canvas.front-qr.${uuid}`}>
        <div className="absolute inset-0">
          {view && <PictureCanvas streams={streams} uuid={uuid} view={view} />}
        </div>
      </FrontLayout>
    </div>
  );
}

/** /participate: this phone's finger on the picture. `pid` says who it is; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const me = useParticipantId("participate", pid);
  return <Participant key={me} pid={me} uuid={uuid} />;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { status, samples, streams, view } = useRoom(imageCanvas, uuid, "participant", pid);
  const [report] = useState(createReporter);
  const onTouch = usePacedTouch((touch) => {
    const changes = report(touch);
    if (changes) {
      samples(changes);
    }
  });
  return (
    <PhoneScreen status={status}>
      {view && (
        <PictureCanvas
          me={pid}
          onTouch={onTouch}
          streams={view.cursors.cursorsOnPhones ? streams : undefined}
          uuid={uuid}
          view={view}
        />
      )}
    </PhoneScreen>
  );
}

/** A phone's screen, only looking on: not counted, so it joins as the front does. */
function Observer({ uuid }: { uuid: string }) {
  const { status, streams, view } = useRoom(imageCanvas, uuid, "front");
  return (
    <PhoneScreen readOnly status={status}>
      {view && (
        <PictureCanvas
          streams={view.cursors.cursorsOnPhones ? streams : undefined}
          uuid={uuid}
          view={view}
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
        <Front uuid={uuid} />
      ) : mode === "participate" ? (
        <Participate pid={pid} uuid={uuid} />
      ) : (
        <Observer uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

/** The emcee's phone: how many are here, a picture to add, and the grid that picks the one everyone touches. */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, view, act } = useRoom(imageCanvas, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const closed = status !== "open";
  return (
    <EmceeLayout
      actions={<Preview pid={pid} uuid={uuid} />}
      status={status}
      title="Emcee"
      tools={[
        {
          id: "cursors",
          label: "Cursors",
          content: view ? (
            <div className="flex flex-col gap-3 text-sm">
              <CursorFields
                cursors={view.cursors}
                onChange={(cursors) => void act({ type: "cursors", cursors })}
              />
            </div>
          ) : (
            <Spinner />
          ),
        },
      ]}
    >
      <main className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <p className="text-sm text-muted-foreground" data-testid="participants">
          {`${view?.here ?? 0} ${view?.here === 1 ? "person" : "people"} here`}
        </p>
        <AddPicture
          disabled={closed}
          onAdd={async (picture) => act({ type: "add", picture: await sendPicture(uuid, picture) })}
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {view ? (
            <PictureGrid
              added={view.added}
              disabled={closed}
              onPick={(picture) => void act({ type: "pick", picture })}
              picture={view.picture}
              uuid={uuid}
            />
          ) : (
            <Spinner />
          )}
        </div>
      </main>
    </EmceeLayout>
  );
}
