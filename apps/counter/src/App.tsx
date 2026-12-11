import { useAgent } from "agents/react";
import { useState } from "react";
import { Button } from "@workspace/ui/components/button";
import { COUNTER_AGENT, COUNTER_INSTANCE } from "../shared/counter.ts";
import type { CounterApi, CounterState } from "../shared/counter.ts";

type ConnectionStatus = "connecting" | "connected" | "disconnected";
type Action = "increment" | "decrement" | "reset";

const STATUS: Record<ConnectionStatus, { dot: string; label: string }> = {
  connecting: { dot: "bg-yellow-500", label: "Connecting…" },
  connected: { dot: "bg-green-500", label: "Connected" },
  disconnected: { dot: "bg-red-500", label: "Disconnected" },
};

function ConnectionIndicator({ status }: { status: ConnectionStatus }) {
  const { dot, label } = STATUS[status];
  return (
    <output className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className={`size-2 rounded-full ${dot}`} />
      {label}
    </output>
  );
}

export function App() {
  const [error, setError] = useState<string | null>(null);
  const agent = useAgent<CounterApi, CounterState>({
    agent: COUNTER_AGENT,
    name: COUNTER_INSTANCE,
  });
  // `identified` and `connectionError` are React state in useAgent, so these re-render.
  // connectionError is only set once the hook stops reconnecting.
  const status: ConnectionStatus = agent.identified
    ? "connected"
    : agent.connectionError
      ? "disconnected"
      : "connecting";
  // Like the agents examples: render a default until the first state arrives.
  const count = agent.state?.count ?? 0;
  const disabled = status !== "connected" || agent.state === undefined;

  const run = async (action: Action) => {
    setError(null);
    try {
      await agent.stub[action]();
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : String(error_));
    }
  };

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <header className="flex flex-col items-center gap-2">
        <h1 className="text-sm font-medium text-muted-foreground">Shared counter</h1>
        <ConnectionIndicator status={status} />
      </header>
      <output className="text-6xl font-semibold tabular-nums" aria-live="polite">
        {count}
      </output>
      <div className="flex gap-2">
        <Button variant="outline" disabled={disabled} onClick={() => void run("decrement")}>
          −1
        </Button>
        <Button disabled={disabled} onClick={() => void run("increment")}>
          +1
        </Button>
        <Button variant="ghost" disabled={disabled} onClick={() => void run("reset")}>
          Reset
        </Button>
      </div>
      {(error ?? agent.connectionError) && (
        <p className="text-sm text-destructive">{error ?? String(agent.connectionError)}</p>
      )}
      <p className="text-xs text-muted-foreground">
        Open this page in another tab: the count syncs live.
      </p>
    </main>
  );
}
