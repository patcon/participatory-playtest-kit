import { useCallback, useState } from "react";
import { useRoom } from "room/react";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Progress } from "@workspace/ui/components/progress";
import { Spinner } from "@workspace/ui/components/spinner";
import { arrivals, LIMITS } from "../shared/arrivals.ts";
import type { EmceeAction, EmceeView } from "../shared/arrivals.ts";
import { Configuration } from "./emcee/Configuration.tsx";
import { Credits } from "./emcee/Credits.tsx";
import { NumberField } from "./emcee/NumberField.tsx";
import { PhaseStepper } from "./emcee/PhaseStepper.tsx";
import { ArrivalFlow } from "./participant/ArrivalFlow.tsx";

/**
 * The front: what a phone shows, start screen included (browsers play sound only after a tap), never
 * counted. Its QR button, floating over the canvas so the colour still fills the screen, puts up a
 * code for the room to join from.
 */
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

/**
 * Who this tab's participant is: an id kept per tab and per `page`, so a reload is the same
 * participant, another tab someone else, and the emcee's preview apart from any /participate.
 */
function tabPid(page: "participate" | "emcee"): string {
  const key = `arrivals.pid.${page}`;
  const own = sessionStorage.getItem(key) ?? crypto.randomUUID().slice(0, 8);
  sessionStorage.setItem(key, own);
  return own;
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const [own] = useState(() => pid ?? tabPid("participate"));
  return <Participant pid={own} uuid={uuid} />;
}

/** A phone arriving, as the room sees `pid`: counted under Connected as it loads, under Ready once it starts. */
function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { view, status, act } = useRoom(arrivals, uuid, "participant", pid);
  const ready = useCallback(() => act({ type: "ready" }), [act]);
  return <ArrivalFlow ready={ready} status={status} view={view} />;
}

/**
 * The emcee's look at a phone. Observing and the front are the same screen here, since a phone that
 * only looks on is what the front is; participating, the emcee arrives as their own participant.
 */
function Preview({ uuid, pid }: { uuid: string; pid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "participate" ? <Participant pid={pid} uuid={uuid} /> : <Front uuid={uuid} />}
    </PreviewSheet>
  );
}

/** How many have arrived against the threshold, over the phones here and the ones that tapped Ready. */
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

/** The front page beside this one: `/:uuid/emcee` shows at `/:uuid/front`. */
function frontPage(): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname.replace(/[^/]*\/?$/, "front")}`;
}

/**
 * Running the room: the steps, Arriving then Activity, how many have arrived against the threshold,
 * and the threshold. Reaching it moves the room on by itself, and so does Back onto a full room,
 * which plays the finale again on every phone. The configuration and the jungle's credits are in
 * the tools drawer.
 */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(arrivals, uuid, "emcee");
  const [pid] = useState(() => previewPid ?? tabPid("emcee"));
  const send = (action: EmceeAction) => void act(action);
  const front = frontPage();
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
            <PhaseStepper onGo={(phase) => send({ phase, type: "phase" })} phase={view.phase} />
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
        <footer className="mt-auto flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            Front screen:{" "}
            <a
              className="break-all text-foreground underline underline-offset-4"
              href={front}
              rel="noreferrer"
              target="_blank"
            >
              {front.replace(/^https?:\/\//, "")}
            </a>
          </p>
        </footer>
      </main>
    </EmceeLayout>
  );
}
