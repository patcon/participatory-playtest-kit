import { Button } from "@workspace/ui/components/shadcn/button";
import { CountStepper } from "@workspace/ui/components/count-stepper";
import { useCounterSims } from "./simulation/index.ts";
import { parseNumber, useSessionState } from "@workspace/ui/hooks/use-session-state";

/** The most sims one tab runs. Past this, every tap fans out to every sim in the tab and the page lags. */
const MAX_SIMS = 50;

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useCounterSims(uuid);
  const [size, setSize] = useSessionState("counter:simulator:sims", parseNumber, 10);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <CountStepper
          disabled={sims.running}
          label="Simulated people"
          max={MAX_SIMS}
          min={1}
          onChange={setSize}
          value={size}
        />
        {sims.running ? (
          <Button variant="outline" onClick={sims.stop}>
            Stop
          </Button>
        ) : (
          <Button onClick={() => sims.start(size)}>Start</Button>
        )}
      </div>
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running
          ? `${sims.open}/${sims.ids.length} connected · ${sims.actions} taps`
          : `${sims.actions} taps last run`}
      </p>
    </div>
  );
}
