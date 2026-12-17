import { useId } from "react";
import { useRoom } from "@workspace/room/react";
import { Button } from "@workspace/ui/components/button";
import { ResetDemoButton } from "@workspace/ui/components/reset-demo-button";
import { Field, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { seatMap } from "./feature.ts";
import { DEFAULT_PLAN, STRATEGIES } from "./simulation/index.ts";
import type { Strategy } from "./simulation/index.ts";
import { useSeatMapSims } from "./sims.ts";
import { SessionValues } from "@workspace/simulator";
import { useSessionValue } from "@workspace/simulator/react";

/** The demo's person, seated mid-grid among the sims. */
export const PERSON = "person";

const LIMITS = {
  side: { min: 1, max: 8 },
  neighbours: { min: 0, max: 8 },
  seconds: { min: 1, max: 600 },
};

const STRATEGY_LABELS: Record<Strategy, string> = {
  "front-right": "In front, then right",
  cardinal: "Any side",
  all: "Any side or diagonal",
};

const STRATEGY_ITEMS = STRATEGIES.map((strategy) => ({
  label: STRATEGY_LABELS[strategy],
  value: strategy,
}));

const inRange = (n: number, { min, max }: { min: number; max: number }) =>
  Number.isFinite(n) && n >= min && n <= max;

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        aria-invalid={!inRange(value, { min, max })}
        className="tabular-nums"
        id={id}
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.target.value))}
        step={step}
        type="number"
        value={String(value)}
      />
    </Field>
  );
}

/** Each session's Simulator plan, kept while its pane is hidden. */
const plannedRows = new SessionValues(DEFAULT_PLAN.rows);
const plannedCols = new SessionValues(DEFAULT_PLAN.cols);
const plannedNeighbours = new SessionValues(DEFAULT_PLAN.neighbours);
const plannedStrategy = new SessionValues<Strategy>(DEFAULT_PLAN.strategy);
const plannedSeconds = new SessionValues(DEFAULT_PLAN.durationMs / 1000);

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useSeatMapSims(uuid);
  const [rows, setRows] = useSessionValue(plannedRows, uuid);
  const [cols, setCols] = useSessionValue(plannedCols, uuid);
  const [neighbours, setNeighbours] = useSessionValue(plannedNeighbours, uuid);
  const [strategy, setStrategy] = useSessionValue(plannedStrategy, uuid);
  const [seconds, setSeconds] = useSessionValue(plannedSeconds, uuid);
  const strategyId = useId();
  const valid =
    Number.isInteger(rows) &&
    Number.isInteger(cols) &&
    inRange(rows, LIMITS.side) &&
    inRange(cols, LIMITS.side) &&
    rows * cols > 1 &&
    inRange(neighbours, LIMITS.neighbours) &&
    inRange(seconds, LIMITS.seconds);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Rows" onChange={setRows} value={rows} {...LIMITS.side} />
        <NumberField label="Columns" onChange={setCols} value={cols} {...LIMITS.side} />
        <NumberField
          label="Neighbours each"
          onChange={setNeighbours}
          step={0.1}
          value={neighbours}
          {...LIMITS.neighbours}
        />
        <NumberField
          label="Over (seconds)"
          onChange={setSeconds}
          value={seconds}
          {...LIMITS.seconds}
        />
      </div>
      <Field>
        <FieldLabel htmlFor={strategyId}>Who they enter</FieldLabel>
        <Select<Strategy>
          items={STRATEGY_ITEMS}
          onValueChange={(next) => next !== null && setStrategy(next)}
          value={strategy}
        >
          <SelectTrigger className="w-full" id={strategyId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STRATEGY_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="flex gap-2">
        <Button
          disabled={!valid}
          onClick={() =>
            sims.start({ rows, cols, neighbours, strategy, durationMs: seconds * 1000 }, PERSON)
          }
        >
          Start
        </Button>
        <Button disabled={!sims.running} onClick={sims.stop} variant="outline">
          Stop
        </Button>
      </div>
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running
          ? `${sims.open}/${sims.ids.length} seated · ${sims.actions} codes entered`
          : valid
            ? `${sims.actions} codes entered last run`
            : `${LIMITS.side.min} to ${LIMITS.side.max} rows and columns, ${LIMITS.neighbours.min} to ${LIMITS.neighbours.max} neighbours, over ${LIMITS.seconds.min} to ${LIMITS.seconds.max} s`}
      </p>
    </div>
  );
}

export function ResetDemo({ uuid }: { uuid: string }) {
  const sims = useSeatMapSims(uuid);
  const { status, act } = useRoom(seatMap, uuid, "emcee");
  return (
    <ResetDemoButton
      description="clears the map and its links, cancelling any simulated participants."
      disabled={status !== "open"}
      onReset={() => {
        sims.stop();
        void act({ type: "reset" });
      }}
    />
  );
}
