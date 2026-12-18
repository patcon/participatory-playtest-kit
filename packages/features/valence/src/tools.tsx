import { Button } from "@workspace/ui/components/shadcn/button";
import { CountStepper } from "@workspace/ui/components/count-stepper";
import { parseNumber, useSessionState } from "@workspace/ui/hooks/use-session-state";
import {
  DEFAULT_GROUPS,
  DEFAULT_MOMENT_GAP_MS,
  MAX_GROUPS,
  useValenceSims,
} from "./simulation/index.ts";

/** The most sims one tab runs. Each sends up to 10 samples a second. */
const MAX_SIMS = 50;
/** The range of the mean time between moments (s). */
const GAP_S = { min: 4, max: 40 };

/**
 * Starts and stops simulated phones watching one shared scene: how many, in how many groups, and
 * how far apart its moments land on average. Each is fixed while a run goes, for the next start.
 */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useValenceSims(uuid);
  const [size, setSize] = useSessionState("valence:simulator:sims", parseNumber, 20);
  const [groups, setGroups] = useSessionState(
    "valence:simulator:groups",
    parseNumber,
    DEFAULT_GROUPS,
  );
  const [gapS, setGapS] = useSessionState(
    "valence:simulator:moment-gap-s",
    parseNumber,
    DEFAULT_MOMENT_GAP_MS / 1000,
  );
  return (
    <div className="flex flex-col gap-3 text-sm">
      <CountStepper
        disabled={sims.running}
        label="Simulated phones"
        max={MAX_SIMS}
        min={1}
        onChange={setSize}
        value={size}
      >
        <span className="text-muted-foreground">{size === 1 ? "sim" : "sims"}</span>
      </CountStepper>
      <CountStepper
        disabled={sims.running}
        label="Groups"
        max={MAX_GROUPS}
        min={1}
        onChange={setGroups}
        value={groups}
      >
        <span className="text-muted-foreground">{groups === 1 ? "group" : "groups"}</span>
      </CountStepper>
      <CountStepper
        disabled={sims.running}
        label="Seconds between moments, on average"
        max={GAP_S.max}
        min={GAP_S.min}
        onChange={setGapS}
        value={gapS}
      >
        <span className="text-muted-foreground">s between moments</span>
      </CountStepper>
      {sims.running ? (
        <Button className="self-start" variant="outline" onClick={sims.stop}>
          Stop
        </Button>
      ) : (
        <Button
          className="self-start"
          onClick={() => sims.start(size, { groups, momentGapMs: gapS * 1000 })}
        >
          Start
        </Button>
      )}
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running
          ? `${sims.open}/${sims.ids.length} connected · ${sims.actions} samples`
          : `${sims.actions} samples last run`}
      </p>
    </div>
  );
}
