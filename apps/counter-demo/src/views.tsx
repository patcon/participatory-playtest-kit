import { useState } from "react";
import { useRoom } from "room/react";
import type { RoomStatus } from "room/client";
import { isSimId } from "simulator";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { Label } from "@workspace/ui/components/label";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { DEMO_PIDS, counter } from "../shared/counter.ts";
import type { Participant } from "../shared/counter.ts";
import { ParticleField } from "./particles/ParticleField.tsx";
import { useCounterSims } from "./simulation/index.ts";

function Count({ count, className }: { count: number; className: string }) {
  return (
    <output className={`font-semibold tabular-nums ${className}`} aria-live="polite">
      {count}
    </output>
  );
}

/**
 * The count over a particle per participant, each pulsing as they tap, under a header whose QR
 * button puts up a code for the room to join from. Fills what holds it.
 */
export function Front({ uuid }: { uuid: string }) {
  const { view, status } = useRoom(counter, uuid, "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout status={status} storageKey={`counter.front-qr.${uuid}`}>
        <div className="absolute inset-0 grid place-items-center overflow-hidden">
          {/* Absent until the first view, so the particles already here appear in place rather than fly in. */}
          {view && (
            <div className="absolute inset-0">
              <ParticleField
                items={view.participants.map(({ id, taps, connected }) => ({
                  id,
                  present: connected,
                  pulses: taps,
                }))}
                label={`${view.participants.length} participants`}
              />
            </div>
          )}
          <div className="relative flex flex-col items-center gap-2 p-6">
            <h1 className="text-sm font-medium text-muted-foreground">Shared counter</h1>
            <Count count={view?.count ?? 0} className="text-8xl" />
          </div>
        </div>
      </FrontLayout>
    </div>
  );
}

/**
 * Who a participant's screen is: in the demo (`/:uuid/demo`), that demo participant; anywhere
 * else, such as `/:uuid/participate` from a QR code, an id of this tab's own, kept per tab, so a
 * reload is the same participant and another tab someone else.
 */
function pidFor(who: keyof typeof DEMO_PIDS): string {
  if (location.pathname.endsWith("/demo")) {
    return DEMO_PIDS[who];
  }
  const key = `counter.pid.${who}`;
  const own = sessionStorage.getItem(key) ?? crypto.randomUUID().slice(0, 8);
  sessionStorage.setItem(key, own);
  return own;
}

export function Participate({ uuid }: { uuid: string }) {
  const [pid] = useState(() => pidFor("person"));
  return <Participant pid={pid} uuid={uuid} />;
}

/** A participant's screen: its own taps, and +1 when it can act. Without `onIncrement` it only looks on. */
function ParticipantScreen({
  taps,
  status,
  onIncrement,
}: {
  taps: number;
  status: RoomStatus;
  onIncrement?: () => void;
}) {
  return (
    <div className="relative flex size-full flex-col">
      <PhoneHeader readOnly={!onIncrement} status={status} />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <h1 className="text-sm font-medium text-muted-foreground">Your counter</h1>
        <Count count={taps} className="text-5xl" />
        <Button disabled={!onIncrement || status !== "open"} onClick={onIncrement}>
          +1
        </Button>
      </div>
    </div>
  );
}

/** A participant's screen, as the room sees `pid`, whichever device holds it. */
function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { view, status, act } = useRoom(counter, uuid, "participant", pid);
  return (
    <ParticipantScreen
      onIncrement={() => void act({ type: "increment" })}
      status={status}
      taps={view?.taps ?? 0}
    />
  );
}

/** A participant's screen that only looks on: not counted, so it joins as the front does. */
function Observer({ uuid }: { uuid: string }) {
  const { status } = useRoom(counter, uuid, "front");
  return <ParticipantScreen status={status} taps={0} />;
}

/**
 * The emcee's look at a participant's screen, or at the front screen. It opens observing;
 * participating, the emcee takes part as their own participant, never as the person.
 */
function Preview({ uuid }: { uuid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  const [pid] = useState(() => pidFor("emcee"));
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

/**
 * Everyone's taps, most first, each beside a bar scaled to whoever has the most: sims marked 🤖,
 * and anyone who's left greyed out.
 */
function TallyList({ participants }: { participants: ReadonlyArray<Participant> }) {
  if (participants.length === 0) {
    return (
      <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
        <div>
          <p className="font-medium text-foreground">No one&rsquo;s here yet</p>
          <p>Open the participant view to join.</p>
        </div>
      </div>
    );
  }
  const most = Math.max(1, ...participants.map((participant) => participant.taps));
  return (
    <ul className="flex flex-col gap-1">
      {participants
        .toSorted((a, b) => b.taps - a.taps)
        .map(({ id, taps, connected }) => (
          <li
            className={`flex items-center gap-2 text-sm ${connected ? "" : "opacity-40"}`}
            key={id}
          >
            <span aria-label={isSimId(id) ? "Sim" : "Person"} role="img">
              {isSimId(id) ? "🤖" : "👤"}
            </span>
            <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
              {id.replace(/^sim-/, "").slice(0, 6)}
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${(taps / most) * 100}%` }}
              />
            </span>
            <span className="w-10 text-right tabular-nums">{taps}</span>
          </li>
        ))}
    </ul>
  );
}

/** "1 person", "0 people", "2 sims". */
function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * Who's here and the total on top, everyone's taps under it (those who left too, unless hidden),
 * and a reset at the bottom.
 */
export function Emcee({ uuid }: { uuid: string }) {
  const { view, status, act } = useRoom(counter, uuid, "emcee");
  const [showLeft, setShowLeft] = useState(true);
  const participants = view?.participants ?? [];
  const here = participants.filter(({ connected }) => connected);
  const sims = here.filter(({ id }) => isSimId(id)).length;
  return (
    <EmceeLayout
      title="Emcee"
      actions={<Preview uuid={uuid} />}
      status={status}
      tools={[{ id: "emcee-tool", label: "Emcee Tool", content: <Placeholder /> }]}
    >
      <main className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-muted-foreground" data-testid="participants">
            {`${plural(here.length - sims, "person", "people")} · ${plural(sims, "sim", "sims")}`}
          </p>
          <p className="text-2xl font-semibold tabular-nums" aria-live="polite">
            {`${view?.count ?? 0} taps`}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <TallyList participants={showLeft ? participants : here} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="destructive"
            disabled={status !== "open"}
            onClick={() => void act({ type: "reset" })}
          >
            Reset
          </Button>
          <Label className="font-normal text-muted-foreground">
            <Checkbox
              checked={showLeft}
              onCheckedChange={(checked) => setShowLeft(checked === true)}
            />
            Show disconnected
          </Label>
        </div>
      </main>
    </EmceeLayout>
  );
}

/** The most sims one tab runs. Past this, every tap fans out to every sim in the tab and the page lags. */
const MAX_SIMS = 50;

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useCounterSims(uuid);
  const [size, setSize] = useState(10);
  const valid = Number.isInteger(size) && size >= 1 && size <= MAX_SIMS;
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <input
          aria-label="Simulated people"
          className="h-8 w-20 rounded-md border bg-transparent px-2 tabular-nums disabled:opacity-50"
          disabled={sims.running}
          max={MAX_SIMS}
          min={1}
          onChange={(event) => setSize(Number(event.target.value))}
          type="number"
          value={String(size)}
        />
        {sims.running ? (
          <Button variant="outline" onClick={sims.stop}>
            Stop
          </Button>
        ) : (
          <Button disabled={!valid} onClick={() => sims.start(size)}>
            Start
          </Button>
        )}
      </div>
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running
          ? `${sims.open}/${sims.ids.length} connected · ${sims.actions} taps`
          : valid
            ? `${sims.actions} taps last run`
            : `1 to ${MAX_SIMS}`}
      </p>
    </div>
  );
}

export function Placeholder() {
  return <p className="text-sm text-muted-foreground">[Placeholder pane]</p>;
}
