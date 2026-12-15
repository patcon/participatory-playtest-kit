import { useCallback, useState } from "react";
import { useParticipantId, useRoom } from "@workspace/room/react";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/spinner";
import { EmceePane, PhaseBadge, Status } from "./emcee/EmceePane.tsx";
import { PhaseFlow } from "./emcee/PhaseFlow.tsx";
import { progressOf } from "./emcee/progressOf.ts";
import { matchmaking } from "./feature.ts";
import type { EmceeAction } from "./feature.ts";
import { PhoneFlow } from "./participant/PhoneFlow.tsx";

/** The room for everyone to see: how far the round has got, and where everyone is. */
export function Front({ uuid }: { uuid: string }) {
  const { view, status } = useRoom(matchmaking, uuid, "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout status={status} storageKey={`matchmaking.front-qr.${uuid}`}>
        {view ? (
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-6">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-semibold">Matchmaking</h1>
              <PhaseBadge snapshot={view} />
            </div>
            <Status phase={view.phase} progress={progressOf(view)} />
            <PhaseFlow snapshot={view} />
          </div>
        ) : (
          <Spinner className="self-center" />
        )}
      </FrontLayout>
    </div>
  );
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  return <Participant pid={useParticipantId("participate", pid)} uuid={uuid} />;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { view, status, act } = useRoom(matchmaking, uuid, "participant", pid);
  const ready = useCallback(() => act({ type: "ready" }), [act]);
  const found = (next: boolean) => void act({ type: "found", found: next });
  return <PhoneFlow found={found} ready={ready} status={status} view={view} />;
}

function Preview({ uuid, pid }: { uuid: string; pid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "participate" ? <Participant pid={pid} uuid={uuid} /> : <Front uuid={uuid} />}
    </PreviewSheet>
  );
}

export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(matchmaking, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const send = (action: EmceeAction) => void act(action);
  return (
    <EmceeLayout actions={<Preview pid={pid} uuid={uuid} />} status={status} title="Emcee">
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col overflow-y-auto p-4">
        {view ? <EmceePane act={send} snapshot={view} /> : <Spinner className="self-center" />}
      </main>
    </EmceeLayout>
  );
}
