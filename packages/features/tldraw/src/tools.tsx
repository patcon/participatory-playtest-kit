import { Button } from "@workspace/ui/components/shadcn/button";
import { CountStepper } from "@workspace/ui/components/count-stepper";
import { parseNumber, useSessionState } from "@workspace/ui/hooks/use-session-state";
import { useScribblers } from "./simulation/index.ts";

/** The most sims one tab runs: each keeps its own copy of the canvas, and hears every other's strokes. */
const MAX_SIMS = 20;

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useScribblers(uuid);
  const [size, setSize] = useSessionState("tldraw:simulator:sims", parseNumber, 5);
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
        {sims.running ? `${sims.open}/${sims.ids.length} drawing` : "No one simulated is drawing"}
      </p>
    </div>
  );
}
