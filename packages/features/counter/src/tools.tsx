import { Button } from "@workspace/ui/components/button";
import { useCounterSims } from "./simulation/index.ts";
import { SessionValues } from "@workspace/simulator";
import { useSessionValue } from "@workspace/simulator/react";

/** The most sims one tab runs. Past this, every tap fans out to every sim in the tab and the page lags. */
const MAX_SIMS = 50;

/** How many sims each session's Simulator is set to, kept while its pane is hidden. */
const plannedSims = new SessionValues(10);

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useCounterSims(uuid);
  const [size, setSize] = useSessionValue(plannedSims, uuid);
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
