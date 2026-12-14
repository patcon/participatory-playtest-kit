import { useId, useState } from "react";
import { RotateCcwIcon } from "lucide-react";
import { useRoom } from "room/react";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { arrivals, LIMITS } from "arrivals/feature";
import { ARRIVAL_SHAPES, DEFAULT_PLAN, SHAPE_LABELS, useArrivalSims } from "arrivals/simulation";
import type { ArrivalShape } from "arrivals/simulation";

/** The most sims one tab runs. Past this, every view fans out to every sim in the tab and the page lags. */
const MAX_SIMS = 50;

/** The trigger shows the shape's name; the list, what it does. */
const SHAPE_ITEMS = ARRIVAL_SHAPES.map((shape) => ({
  label: SHAPE_LABELS[shape].split(":")[0],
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

/**
 * Simulated people arriving: how many, over how long, and in what shape. Each sim arrives at its
 * own time drawn from the shape. Under the room's Connected count a sim's socket opens as it
 * arrives; under Ready it connects at Start and taps Ready as it arrives. Start begins a fresh run;
 * Stop takes every sim away. The sims belong to this tab's session, so they keep coming with the
 * pane hidden.
 */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useArrivalSims(uuid);
  const { view } = useRoom(arrivals, uuid, "emcee");
  const [people, setPeople] = useState(DEFAULT_PLAN.people);
  const [seconds, setSeconds] = useState(DEFAULT_PLAN.durationMs / 1000);
  const [shape, setShape] = useState<ArrivalShape>(DEFAULT_PLAN.shape);
  const shapeId = useId();
  const valid = inRange(people, { min: 1, max: MAX_SIMS }) && inRange(seconds, LIMITS.durationS);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="People" max={MAX_SIMS} min={1} onChange={setPeople} value={people} />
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
                {SHAPE_LABELS[item.value]}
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

/**
 * Back to the first screen: this tab's sims stopped first, so they don't fill the room straight
 * back up, then the room reset as the emcee resets it. Phones stay in the room and keep counting.
 */
export function ResetDemo({ uuid }: { uuid: string }) {
  const sims = useArrivalSims(uuid);
  const { status, act } = useRoom(arrivals, uuid, "emcee");
  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <p className="text-muted-foreground">
        Back to Arriving, cancelling any simulated participants.
      </p>
      <Button
        disabled={status !== "open"}
        onClick={() => {
          sims.stop();
          void act({ type: "reset" });
        }}
        variant="destructive"
      >
        <RotateCcwIcon />
        Reset demo
      </Button>
    </div>
  );
}
