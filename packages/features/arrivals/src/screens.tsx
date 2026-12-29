import { useState } from "react";
import { useParticipantId, useRoom } from "@workspace/room/react";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Progress } from "@workspace/ui/components/shadcn/progress";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { Stepper } from "@workspace/ui/components/stepper";
import type { StepperStep } from "@workspace/ui/components/stepper";
import { arrivals, LIMITS } from "./feature.ts";
import type { EmceeAction, EmceeView, Phase } from "./feature.ts";
import { Configuration } from "./emcee/Configuration.tsx";
import { Credits } from "./emcee/Credits.tsx";
import { NumberField } from "./emcee/NumberField.tsx";
import { ArrivalFlow } from "./participant/ArrivalFlow.tsx";

const PHASES: ReadonlyArray<StepperStep<Phase>> = [
  { label: "Arriving", value: "arriving" },
  { label: "Activity", value: "activity" },
];

export function Front({ uuid }: { uuid: string }) {
  const { view, status } = useRoom(arrivals, uuid, "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout overlaid status={status} storageKey={`arrivals.front-qr.${uuid}`}>
        <div className="absolute inset-0 grid">
          <ArrivalFlow status={status} view={view} />
        </div>
      </FrontLayout>
    </div>
  );
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  return <Participant pid={useParticipantId("participate", pid)} uuid={uuid} />;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { view, status, act } = useRoom(arrivals, uuid, "participant", pid);
  const ready = () => act({ type: "ready" });
  return (
    <ArrivalFlow
      header={<PhoneHeader overlaid status={status} />}
      ready={ready}
      status={status}
      view={view}
    />
  );
}

/** A phone's screen that only looks on: it joins as the front does, so it never counts. */
function Observer({ uuid }: { uuid: string }) {
  const { view, status } = useRoom(arrivals, uuid, "front");
  return (
    <ArrivalFlow
      header={<PhoneHeader overlaid readOnly status={status} />}
      status={status}
      view={view}
    />
  );
}

/**
 * The emcee's look at a phone's screen, or at the front screen. It opens observing; participating,
 * the emcee takes part as their own participant, never as the person.
 */
function Preview({ uuid, pid }: { uuid: string; pid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front uuid={uuid} />
      ) : mode === "participate" ? (
        <Participant pid={pid} uuid={uuid} />
      ) : (
        <Observer uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

function Arrived({ view }: { view: EmceeView }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted-foreground" data-testid="phones">
          {`${view.connected} connected · ${view.ready} ready`}
        </span>
        <span aria-live="polite" className="font-medium tabular-nums">
          {`${view.count} of ${view.threshold}`}
        </span>
      </div>
      <Progress
        aria-label="Arrived"
        max={view.threshold}
        value={Math.min(view.count, view.threshold)}
      />
    </div>
  );
}

export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(arrivals, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const send = (action: EmceeAction) => void act(action);
  return (
    <EmceeLayout
      actions={<Preview pid={pid} uuid={uuid} />}
      status={status}
      title="Emcee"
      tools={[
        {
          id: "configuration",
          label: "Configuration",
          content: view ? <Configuration act={send} view={view} /> : <Spinner />,
        },
        { id: "meta", label: "Meta", content: <Credits /> },
      ]}
    >
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        {view ? (
          <>
            <Stepper
              onGo={(phase) => send({ phase, type: "phase" })}
              steps={PHASES}
              value={view.phase}
            />
            <Arrived view={view} />
            <NumberField
              description="Reaching it moves the room on to Activity."
              label="Threshold"
              max={LIMITS.threshold.max}
              min={LIMITS.threshold.min}
              onChange={(threshold) => send({ threshold, type: "threshold" })}
              value={view.threshold}
            />
          </>
        ) : (
          <Spinner className="self-center" />
        )}
      </main>
    </EmceeLayout>
  );
}
