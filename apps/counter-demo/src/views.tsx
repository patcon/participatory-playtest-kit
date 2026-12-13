import { useState } from "react";
import { useAgent } from "agents/react";
import { isSimId } from "simulator";
import { Button } from "@workspace/ui/components/button";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import {
  COUNTER_AGENT,
  EMCEE_SEAT_QUERY,
  PERSON_QUERY,
  answerPing,
  parseCounterMessage,
} from "../shared/counter.ts";
import type { CounterApi, CounterState } from "../shared/counter.ts";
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

/** The count over a particle per participant, each pulsing as they tap. Fills what holds it. */
export function Front({ uuid }: { uuid: string }) {
  // Null until the first list, so the particles already here appear in place rather than fly in.
  const [items, setItems] = useState<Array<ParticleItem> | null>(null);
  const { count } = useCounter(uuid, {
    onMessage: (event) => {
      const message = parseCounterMessage(event.data);
      if (message?.type === "counter.participants") {
        setItems(message.participants.map(({ id, taps }) => ({ id, present: true, pulses: taps })));
      }
    },
  });
  return (
    <div className="relative grid min-h-64 place-items-center place-self-stretch overflow-hidden">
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
  );
}

export function Participate({ uuid }: { uuid: string }) {
  return <Participant query={PERSON_QUERY} uuid={uuid} />;
}

/**
 * A participant's screen, as the room sees whoever holds `query`'s seat. With no query it only looks
 * on: not counted, and +1 is disabled. The query is read once, at connect: key it to change seats.
 */
function Participant({ uuid, query }: { uuid: string; query?: Record<string, string> }) {
  const [yours, setYours] = useState(0);
  const { stub, disabled } = useCounter(uuid, {
    query,
    onMessage: (event) => {
      const message = parseCounterMessage(event.data);
      if (message?.type === "counter.yours") {
        setYours(message.taps);
      }
    },
  });
  return (
    <div className="flex flex-col items-center gap-4 p-6">
      <h1 className="text-sm font-medium text-muted-foreground">Your counter</h1>
      <Count count={yours} className="text-5xl" />
      <Button disabled={disabled || !query} onClick={() => void stub.increment()}>
        +1
      </Button>
    </div>
  );
}

/**
 * The emcee's look at a participant's screen, or at the front screen. It opens observing;
 * participating, the emcee takes their own seat.
 */
function Preview({ uuid }: { uuid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front uuid={uuid} />
      ) : (
        <Participant
          key={mode}
          query={mode === "participate" ? EMCEE_SEAT_QUERY : undefined}
          uuid={uuid}
        />
      )}
    </PreviewSheet>
  );
}

export function Emcee({ uuid }: { uuid: string }) {
  const [participants, setParticipants] = useState<Array<string>>([]);
  const { count, stub, disabled, identified } = useCounter(uuid, {
    onMessage: (event) => {
      const message = parseCounterMessage(event.data);
      if (message?.type === "counter.participants") {
        setParticipants(message.participants.map((participant) => participant.id));
      }
    },
  });
  const sims = participants.filter(isSimId).length;
  return (
    <EmceeLayout
      title="Emcee"
      actions={<Preview uuid={uuid} />}
      status={identified ? "open" : "connecting"}
      tools={[{ id: "emcee-tool", label: "Emcee Tool", content: <Placeholder /> }]}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <Count count={count} className="text-3xl" />
        <p className="text-sm text-muted-foreground" data-testid="participants">
          {`${participants.length - sims} people · ${sims} sims`}
        </p>
        <Button variant="ghost" disabled={disabled} onClick={() => void stub.reset()}>
          Reset
        </Button>
      </div>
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
