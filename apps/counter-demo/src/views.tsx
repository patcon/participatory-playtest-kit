import { useState } from "react";
import { useAgent } from "agents/react";
import { isSimId } from "simulator";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { Label } from "@workspace/ui/components/label";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import {
  COUNTER_AGENT,
  PARTICIPANT_QUERY,
  answerPing,
  demoSeatQuery,
  parseCounterMessage,
} from "../shared/counter.ts";
import type {
  CounterApi,
  CounterState,
  DemoSeat,
  Participant,
  SeatQuery,
} from "../shared/counter.ts";
import { ParticleField } from "./particles/ParticleField.tsx";
import type { ParticleItem } from "./particles/particleEvents.ts";
import { useCounterSims } from "./simulation/index.ts";

/** One counter per demo session: the agent instance is named after the session uuid. */
function useCounter(
  uuid: string,
  options: { query?: Record<string, string>; onMessage?: (event: MessageEvent) => void } = {},
) {
  const agent = useAgent<CounterApi, CounterState>({
    agent: COUNTER_AGENT,
    name: uuid,
    protocol: location.protocol === "https:" ? "wss" : "ws",
    ...options,
    onMessage: (event) => {
      answerPing(event.data, (message) => agent.send(message));
      options.onMessage?.(event);
    },
  });
  const disabled = !agent.identified || agent.state === undefined;
  return {
    count: agent.state?.count ?? 0,
    stub: agent.stub,
    disabled,
    identified: agent.identified,
  };
}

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
  // Null until the first list, so the particles already here appear in place rather than fly in.
  const [items, setItems] = useState<Array<ParticleItem> | null>(null);
  const { count, identified } = useCounter(uuid, {
    onMessage: (event) => {
      const message = parseCounterMessage(event.data);
      if (message?.type === "counter.participants") {
        setItems(
          message.participants.map(({ id, taps, connected }) => ({
            id,
            present: connected,
            pulses: taps,
          })),
        );
      }
    },
  });
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout
        status={identified ? "open" : "connecting"}
        storageKey={`counter.front-qr.${uuid}`}
      >
        <div className="absolute inset-0 grid place-items-center overflow-hidden">
          {items && (
            <div className="absolute inset-0">
              <ParticleField items={items} label={`${items.length} participants`} />
            </div>
          )}
          <div className="relative flex flex-col items-center gap-2 p-6">
            <h1 className="text-sm font-medium text-muted-foreground">Shared counter</h1>
            <Count count={count} className="text-8xl" />
          </div>
        </div>
      </FrontLayout>
    </div>
  );
}

/**
 * The query for a participant's screen as `seat`: in the demo (`/:uuid/demo`), that demo seat;
 * anywhere else, such as `/:uuid/participate` from a QR code, a seat of this tab's own in its
 * place, kept per tab, so a reload is the same participant and another tab someone else.
 */
function seatQuery(seat: DemoSeat): SeatQuery {
  if (location.pathname.endsWith("/demo")) {
    return demoSeatQuery(seat);
  }
  const key = `counter.seat.${seat}`;
  const own = sessionStorage.getItem(key) ?? crypto.randomUUID().slice(0, 8);
  sessionStorage.setItem(key, own);
  return { ...PARTICIPANT_QUERY, seat: own };
}

export function Participate({ uuid }: { uuid: string }) {
  const [query] = useState(() => seatQuery("person"));
  return <Participant query={query} uuid={uuid} />;
}

/**
 * A participant's screen, as the room sees whoever holds `query`'s seat. With no query it only looks
 * on: not counted, and +1 is disabled. The query is read once, at connect: key it to change seats.
 */
function Participant({ uuid, query }: { uuid: string; query?: SeatQuery }) {
  const [yours, setYours] = useState(0);
  const { stub, disabled, identified } = useCounter(uuid, {
    query,
    onMessage: (event) => {
      const message = parseCounterMessage(event.data);
      if (message?.type === "counter.yours") {
        setYours(message.taps);
      }
    },
  });
  return (
    <div className="relative flex size-full flex-col">
      <PhoneHeader readOnly={!query} status={identified ? "open" : "connecting"} />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <h1 className="text-sm font-medium text-muted-foreground">Your counter</h1>
        <Count count={yours} className="text-5xl" />
        <Button disabled={disabled || !query} onClick={() => void stub.increment()}>
          +1
        </Button>
      </div>
    </div>
  );
}

/**
 * The emcee's look at a participant's screen, or at the front screen. It opens observing;
 * participating, the emcee takes their own seat, never the person's.
 */
function Preview({ uuid }: { uuid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  const [seat] = useState(() => seatQuery("emcee"));
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front uuid={uuid} />
      ) : (
        <Participant key={mode} query={mode === "participate" ? seat : undefined} uuid={uuid} />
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
  const [participants, setParticipants] = useState<Array<Participant>>([]);
  const [showLeft, setShowLeft] = useState(true);
  const here = participants.filter(({ connected }) => connected);
  const { count, stub, disabled, identified } = useCounter(uuid, {
    onMessage: (event) => {
      const message = parseCounterMessage(event.data);
      if (message?.type === "counter.participants") {
        setParticipants(message.participants);
      }
    },
  });
  const sims = here.filter(({ id }) => isSimId(id)).length;
  return (
    <EmceeLayout
      title="Emcee"
      actions={<Preview uuid={uuid} />}
      status={identified ? "open" : "connecting"}
      tools={[{ id: "emcee-tool", label: "Emcee Tool", content: <Placeholder /> }]}
    >
      <main className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-muted-foreground" data-testid="participants">
            {`${plural(here.length - sims, "person", "people")} · ${plural(sims, "sim", "sims")}`}
          </p>
          <p className="text-2xl font-semibold tabular-nums" aria-live="polite">
            {`${count} taps`}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <TallyList participants={showLeft ? participants : here} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button variant="destructive" disabled={disabled} onClick={() => void stub.reset()}>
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
