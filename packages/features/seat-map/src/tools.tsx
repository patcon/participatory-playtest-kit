import { useId } from "react";
import { ShuffleIcon } from "lucide-react";
import { useRoom } from "@workspace/room/react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { ResetDemoButton } from "@workspace/ui/components/reset-demo-button";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Input } from "@workspace/ui/components/shadcn/input";
import { SelectField } from "@workspace/ui/components/select-field";
import { SliderField } from "@workspace/ui/components/slider-field";
import { seatMap } from "./feature.ts";
import { DEFAULT_PLAN, ROOMS, STRATEGIES, chairsOf } from "./simulation/index.ts";
import type { RoomName, RoomPlan, Strategy } from "./simulation/index.ts";
import { useSeatMapSims } from "./sims.ts";
import { parseNumber, parseOneOf, useSessionState } from "@workspace/ui/hooks/use-session-state";

/** The demo's person, seated mid-room among the sims: the pid the demo shell gives them (its `DEMO_PIDS`). */
export const PERSON = "person";

const LIMITS = {
  empty: { min: 0, max: 0.5 },
  neighbours: { min: 0, max: 8 },
  seconds: { min: 1, max: 600 },
};

// `Object.keys` forgets its object's keys.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const ROOM_NAMES = Object.keys(ROOMS) as Array<RoomName>;
const ROOM_ITEMS = ROOM_NAMES.map((name) => ({ label: ROOMS[name].label, value: name }));

const STRATEGY_LABELS: Record<Strategy, string> = {
  "front-right": "In front, then right",
  cardinal: "Any side",
  all: "Any side or diagonal",
};

const STRATEGY_ITEMS = STRATEGIES.map((strategy) => ({
  label: STRATEGY_LABELS[strategy],
  value: strategy,
}));

const percent = (share: number) => `${Math.round(share * 100)}%`;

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

/** The room from above, folded away until it's wanted, its front at the top: who sits where, the person in amber, and empty chairs as outlines. */
function SeatingPlan({ room }: { room: RoomPlan }) {
  const { all, taken, person } = chairsOf(room);
  const seated = new Set(taken);
  const [xs, ys] = [all.map(({ x }) => x), all.map(({ y }) => y)];
  const [left, top] = [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5];
  return (
    <details className="rounded-lg border px-3 py-2" data-testid="room-view">
      <summary className="cursor-pointer select-none">Room view</summary>
      <p className="pt-2 text-center text-xs text-muted-foreground">Front of the room</p>
      <svg
        aria-label={`${taken.length} people, ${all.length - taken.length} empty chairs`}
        className="mt-1 max-h-36 w-full"
        data-testid="seating-plan"
        role="img"
        viewBox={`${left} ${top} ${Math.max(...xs) + 0.5 - left} ${Math.max(...ys) + 0.5 - top}`}
      >
        {all.map((chair) => (
          <circle
            className={
              chair === person
                ? "fill-amber-400"
                : seated.has(chair)
                  ? "fill-primary"
                  : "fill-none stroke-muted-foreground"
            }
            cx={chair.x}
            cy={chair.y}
            key={`${chair.row},${chair.col}`}
            r={0.28}
            strokeWidth={0.05}
          />
        ))}
      </svg>
    </details>
  );
}

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useSeatMapSims(uuid);
  const [name, setName] = useSessionState<RoomName>(
    "seat-map:simulator:room",
    parseOneOf(ROOM_NAMES),
    "theatre",
  );
  const [empty, setEmpty] = useSessionState(
    "seat-map:simulator:empty",
    parseNumber,
    DEFAULT_PLAN.empty,
  );
  const [seed, setSeed] = useSessionState(
    "seat-map:simulator:seed",
    parseNumber,
    DEFAULT_PLAN.seed,
  );
  const [neighbours, setNeighbours] = useSessionState(
    "seat-map:simulator:neighbours",
    parseNumber,
    DEFAULT_PLAN.neighbours,
  );
  const [strategy, setStrategy] = useSessionState(
    "seat-map:simulator:strategy",
    parseOneOf(STRATEGIES),
    DEFAULT_PLAN.strategy,
  );
  const [seconds, setSeconds] = useSessionState(
    "seat-map:simulator:seconds",
    parseNumber,
    DEFAULT_PLAN.durationMs / 1000,
  );
  const { layout, rows, cols } = ROOMS[name];
  const room: RoomPlan = { layout, rows, cols, empty, seed };
  const valid = inRange(neighbours, LIMITS.neighbours) && inRange(seconds, LIMITS.seconds);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <SelectField items={ROOM_ITEMS} label="Room" onChange={setName} value={name} />
      <SliderField
        {...LIMITS.empty}
        format={percent}
        label="Empty chairs"
        onChange={setEmpty}
        step={0.05}
        value={empty}
      />
      <SeatingPlan room={room} />
      <Button
        disabled={layout !== "loose" && empty === 0}
        onClick={() => setSeed(seed + 1)}
        size="sm"
        variant="outline"
      >
        <ShuffleIcon />
        Rearrange chairs
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="PINs submitted"
          onChange={setNeighbours}
          step={0.1}
          value={neighbours}
          {...LIMITS.neighbours}
        />
        <NumberField
          label="Duration (s)"
          onChange={setSeconds}
          value={seconds}
          {...LIMITS.seconds}
        />
      </div>
      <SelectField
        items={STRATEGY_ITEMS}
        label="Auto-submit PINs from…"
        onChange={setStrategy}
        value={strategy}
      />
      <div className="flex gap-2">
        <Button
          disabled={!valid}
          onClick={() =>
            sims.start({ ...room, neighbours, strategy, durationMs: seconds * 1000 }, PERSON)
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
            : `${LIMITS.neighbours.min} to ${LIMITS.neighbours.max} PINs submitted, over ${LIMITS.seconds.min} to ${LIMITS.seconds.max} s`}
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
