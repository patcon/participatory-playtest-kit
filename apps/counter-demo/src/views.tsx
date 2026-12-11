import { useAgent } from "agents/react";
import { Button } from "@workspace/ui/components/button";
import { COUNTER_AGENT } from "../shared/counter.ts";
import type { CounterApi, CounterState } from "../shared/counter.ts";

/** One counter per demo session: the agent instance is named after the session uuid. */
function useCounter(uuid: string) {
  const agent = useAgent<CounterApi, CounterState>({
    agent: COUNTER_AGENT,
    name: uuid,
    protocol: location.protocol === "https:" ? "wss" : "ws",
  });
  const disabled = !agent.identified || agent.state === undefined;
  return { count: agent.state?.count ?? 0, stub: agent.stub, disabled };
}

function Count({ count, className }: { count: number; className: string }) {
  return (
    <output className={`font-semibold tabular-nums ${className}`} aria-live="polite">
      {count}
    </output>
  );
}

export function Front({ uuid }: { uuid: string }) {
  const { count } = useCounter(uuid);
  return (
    <div className="flex flex-col items-center gap-2 p-6">
      <h1 className="text-sm font-medium text-muted-foreground">Shared counter</h1>
      <Count count={count} className="text-8xl" />
    </div>
  );
}

export function Participate({ uuid }: { uuid: string }) {
  const { count, stub, disabled } = useCounter(uuid);
  return (
    <div className="flex flex-col items-center gap-4 p-6">
      <Count count={count} className="text-5xl" />
      <div className="flex gap-2">
        <Button variant="outline" disabled={disabled} onClick={() => void stub.decrement()}>
          −1
        </Button>
        <Button disabled={disabled} onClick={() => void stub.increment()}>
          +1
        </Button>
      </div>
    </div>
  );
}

export function Emcee({ uuid }: { uuid: string }) {
  const { count, stub, disabled } = useCounter(uuid);
  return (
    <div className="flex flex-col items-center gap-4 p-6">
      <Count count={count} className="text-3xl" />
      <Button variant="ghost" disabled={disabled} onClick={() => void stub.reset()}>
        Reset
      </Button>
    </div>
  );
}

export function Simulator({ uuid }: { uuid: string }) {
  const { stub, disabled } = useCounter(uuid);
  const tap = () => Promise.all(Array.from({ length: 10 }, () => stub.increment()));
  return (
    <Button variant="outline" disabled={disabled} onClick={() => void tap()}>
      10 participants tap +1
    </Button>
  );
}
