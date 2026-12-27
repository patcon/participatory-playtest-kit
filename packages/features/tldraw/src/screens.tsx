import { useState } from "react";
import type { Editor } from "tldraw";
import { useParticipantId } from "@workspace/room/react";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { Canvas, useCanvas } from "./Canvas.tsx";
import { CanvasTool } from "./CanvasTool.tsx";

/** The whole drawing, kept in view as it grows. It only shows: no one can draw here. */
export function Front({ uuid }: { uuid: string }) {
  const connection = useCanvas(uuid, "front", "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout overlaid status={connection.status} storageKey={`tldraw.front-qr.${uuid}`}>
        <Canvas connection={connection} />
      </FrontLayout>
    </div>
  );
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  return <Participant pid={useParticipantId("participate", pid)} uuid={uuid} />;
}

/** A participant's screen: the canvas, drawn on as `pid`, or only looked at when `readOnly`. */
function Participant({
  uuid,
  pid,
  readOnly = false,
}: {
  uuid: string;
  pid: string;
  readOnly?: boolean;
}) {
  const connection = useCanvas(uuid, readOnly ? "front" : "participant", pid);
  return (
    <div className="relative flex size-full flex-col place-self-stretch">
      <PhoneHeader readOnly={readOnly} status={connection.status} />
      <div className="relative min-h-64 flex-1">
        <Canvas connection={connection} />
      </div>
    </div>
  );
}

/** The emcee's look at a participant's screen, or at the front. Participating, they're someone else on the canvas. */
function Preview({ uuid, pid }: { uuid: string; pid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front uuid={uuid} />
      ) : (
        // Keyed, so changing mode connects again as the other role.
        <Participant key={mode} pid={pid} readOnly={mode === "observe"} uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

/** The emcee draws like anyone else, and has a tool to clear the canvas, and limit participants' tools and everyone's zoom. */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const pid = useParticipantId("emcee", previewPid);
  const connection = useCanvas(uuid, "emcee", `${pid}-host`);
  const [editor, setEditor] = useState<Editor>();
  return (
    <EmceeLayout
      actions={<Preview pid={pid} uuid={uuid} />}
      status={connection.status}
      title="Emcee"
      tools={[
        {
          id: "canvas",
          label: "Canvas",
          content: editor ? (
            <CanvasTool connected={connection.status === "open"} editor={editor} />
          ) : (
            <Spinner />
          ),
        },
      ]}
    >
      <main className="relative min-h-64 flex-1">
        <Canvas connection={connection} onEditor={setEditor} />
      </main>
    </EmceeLayout>
  );
}
