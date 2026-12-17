import { useId } from "react";
import { useRoom } from "@workspace/room/react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CountStepper } from "@workspace/ui/components/count-stepper";
import { ResetDemoButton } from "@workspace/ui/components/reset-demo-button";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Input } from "@workspace/ui/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import { arrivals, LIMITS } from "./feature.ts";
import { ARRIVAL_SHAPES, DEFAULT_PLAN, SHAPE_LABELS, useArrivalSims } from "./simulation/index.ts";
import type { ArrivalShape } from "./simulation/index.ts";
import { parseNumber, parseOneOf, useSessionState } from "@workspace/ui/hooks/use-session-state";

const MAX_SIMS = 50;

const SHAPE_ITEMS = ARRIVAL_SHAPES.map((shape) => ({
  label: SHAPE_LABELS[shape].name,
  value: shape,
}));

const inRange = (n: number, { min, max }: { min: number; max: number }) =>
  Number.isInteger(n) && n >= min && n <= max;

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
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
        type="number"
        value={String(value)}
      />
    </Field>
  );
}

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useArrivalSims(uuid);
  const { view } = useRoom(arrivals, uuid, "emcee");
  const [people, setPeople] = useSessionState(
    "arrivals:simulator:people",
    parseNumber,
    DEFAULT_PLAN.people,
  );
  const [seconds, setSeconds] = useSessionState(
    "arrivals:simulator:seconds",
    parseNumber,
    DEFAULT_PLAN.durationMs / 1000,
  );
  const [shape, setShape] = useSessionState(
    "arrivals:simulator:shape",
    parseOneOf(ARRIVAL_SHAPES),
    DEFAULT_PLAN.shape,
  );
  const shapeId = useId();
  const peopleId = useId();
  const valid = inRange(seconds, LIMITS.durationS);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor={peopleId}>People</FieldLabel>
          <CountStepper
            id={peopleId}
            label="People"
            max={MAX_SIMS}
            min={1}
            onChange={setPeople}
            value={people}
          />
        </Field>
        <NumberField
          label="Over (seconds)"
          max={LIMITS.durationS.max}
          min={LIMITS.durationS.min}
          onChange={setSeconds}
          value={seconds}
        />
      </div>
      <Field>
        <FieldLabel htmlFor={shapeId}>Shape</FieldLabel>
        <Select<ArrivalShape>
          items={SHAPE_ITEMS}
          onValueChange={(next) => next !== null && setShape(next)}
          value={shape}
        >
          <SelectTrigger className="w-full" id={shapeId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SHAPE_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}: {SHAPE_LABELS[item.value].description}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="flex gap-2">
        <Button
          disabled={!valid || view === undefined}
          onClick={() =>
            view && sims.start({ people, durationMs: seconds * 1000, shape, source: view.source })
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
          ? `${sims.open}/${sims.ids.length} connected · ${sims.actions} ready`
          : valid
            ? `${sims.actions} ready last run`
            : `1 to ${MAX_SIMS} people, over ${LIMITS.durationS.min} to ${LIMITS.durationS.max} s`}
      </p>
    </div>
  );
}

export function ResetDemo({ uuid }: { uuid: string }) {
  const sims = useArrivalSims(uuid);
  const { status, act } = useRoom(arrivals, uuid, "emcee");
  return (
    <ResetDemoButton
      description="back to Arriving, cancelling any simulated participants."
      disabled={status !== "open"}
      onReset={() => {
        sims.stop();
        void act({ type: "reset" });
      }}
    />
  );
}
