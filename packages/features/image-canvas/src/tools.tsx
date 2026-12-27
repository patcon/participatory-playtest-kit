import { CountStepper } from "@workspace/ui/components/count-stepper";
import { Button } from "@workspace/ui/components/shadcn/button";
import { parseNumber, useSessionState } from "@workspace/ui/hooks/use-session-state";
import { useTouchSims } from "./simulation/index.ts";

/** The most sims one tab runs. Each sends up to 10 samples a second. */
const MAX_SIMS = 50;

/** Simulated phones, their fingers wandering between spots on the picture they're all drawn to. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useTouchSims(uuid);
  const [size, setSize] = useSessionState("image-canvas:simulator:sims", parseNumber, 20);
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
          <Button onClick={sims.stop} variant="outline">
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
