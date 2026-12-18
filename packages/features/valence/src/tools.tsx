import { Button } from "@workspace/ui/components/shadcn/button";
import { CountStepper } from "@workspace/ui/components/count-stepper";
import { parseNumber, useSessionState } from "@workspace/ui/hooks/use-session-state";
import { useValenceSims } from "./simulation/index.ts";

/** The most sims one tab runs. Each sends up to 10 samples a second. */
const MAX_SIMS = 50;

/** Starts and stops simulated phones watching one shared scene. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useValenceSims(uuid);
  const [size, setSize] = useSessionState("valence:simulator:sims", parseNumber, 20);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <CountStepper
          disabled={sims.running}
          label="Simulated phones"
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
          ? `${sims.open}/${sims.ids.length} connected · ${sims.actions} samples`
          : `${sims.actions} samples last run`}
      </p>
    </div>
  );
}
