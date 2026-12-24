import type { ReactNode } from "react";
import type { DataInput } from "@workspace/datasets";
import { useRoom } from "@workspace/room/react";
import type { CrowdState } from "@workspace/simulator";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CountStepper } from "@workspace/ui/components/count-stepper";
import { DataPane } from "@workspace/ui/components/data-pane";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { valence } from "./feature.ts";
import { usePhones } from "./hooks/usePhones.ts";
import type { Streams } from "./hooks/usePhones.ts";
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
 * Starts and stops simulated phones: how many, and any more of a run's settings as `children`. Each
 * is fixed while a run goes, for the next start.
 */
export function SimulatorPane({
  sims,
  start,
  children,
}: {
  sims: CrowdState & { stop: () => void };
  start: (size: number) => void;
  children?: ReactNode;
}) {
  const [size, setSize] = useSessionState("valence:simulator:sims", parseNumber, 20);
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
      {children}
      {sims.running ? (
        <Button className="self-start" variant="outline" onClick={sims.stop}>
          Stop
        </Button>
      ) : (
        <Button className="self-start" onClick={() => start(size)}>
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

/** Simulated phones watching one shared scene: how many, in how many groups, and how far apart its moments land on average. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useValenceSims(uuid);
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
    <SimulatorPane
      sims={sims}
      start={(size) => sims.start(size, { groups, momentGapMs: gapS * 1000 })}
    >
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
    </SimulatorPane>
  );
}

/**
 * The room's data inputs: samples and imported datasets, each summarised over the phones here. The
 * front's traces colour, group and order phones by their columns, as the emcee's Front tool picks.
 */
export function DataInputsPane({
  streams,
  inputs,
  onChange,
}: {
  streams: Streams;
  /** Undefined until the room's first view. */
  inputs: ReadonlyArray<DataInput> | undefined;
  onChange: (inputs: Array<DataInput>) => void;
}) {
  const ids = usePhones(streams).map((phone) => phone.id);
  return inputs ? <DataPane ids={ids} inputs={inputs} onChange={onChange} /> : <Spinner />;
}

/** `DataInputsPane` over valence's own room. */
export function Data({ uuid }: { uuid: string }) {
  const { view, act, streams } = useRoom(valence, uuid, "emcee");
  return (
    <DataInputsPane
      inputs={view?.inputs}
      onChange={(inputs) => void act({ type: "inputs", inputs })}
      streams={streams}
    />
  );
}
