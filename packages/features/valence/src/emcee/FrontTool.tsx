import { useId } from "react";
import { aboutSource } from "@workspace/datasets";
import type { ColumnKind, ColumnRef, Dataset, DataInput } from "@workspace/datasets";
import { useEmceeFrame } from "@workspace/ui/components/emcee-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/shadcn/dialog";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { SliderField } from "@workspace/ui/components/slider-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import { useSessionState } from "@workspace/ui/hooks/use-session-state";
import type { TracesSettings } from "@workspace/valence-traces/settings";
import { DownloadIcon, SettingsIcon } from "lucide-react";
import {
  DEFAULT_NEIGHBOURHOODS,
  DEFAULT_TRACES,
  FrontDisplaySchema,
  GEOMETRIES,
  VIEWS,
} from "../display.ts";
import type { ColorBy, FrontDisplay, GroupBy, OrderBy } from "../display.ts";
import type { EmceeAction, EmceeView } from "../feature.ts";
import type { ValenceEasing } from "../remote/lib/valenceColor.ts";
import { DEFAULT_TUNING, KNOB_KEYS, KNOBS } from "../tuning.ts";
import { useClusters, usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { groupsDataset } from "./groupsDataset.ts";

type Traces = Extract<FrontDisplay, { kind: "traces" }>;
type Neighbourhoods = Extract<FrontDisplay, { kind: "neighbourhoods" }>;
/** A display with options behind the gear. */
type Tuned = Traces | Neighbourhoods;
type Item<T extends string> = { label: string; value: T };

const SHOWS: Array<Item<FrontDisplay["kind"]>> = [
  { label: "Bars", value: "bars" },
  { label: "Traces", value: "traces" },
  { label: "Neighbourhoods", value: "neighbourhoods" },
];

const TRAIL_SECONDS = [5, 10, 30, 60, 120, 300];

/** A column's item value. JSON, so no input id or column name can run into another, or into a fixed item. */
const keyOf = ({ dataset, column }: ColumnRef) => JSON.stringify([dataset, column]);

/** Every column of `kinds` in the loaded inputs, as items naming the input. */
function columnItems(
  inputs: ReadonlyArray<DataInput>,
  kinds: ReadonlyArray<ColumnKind>,
): Array<Item<string> & { ref: ColumnRef }> {
  return inputs.flatMap(({ id, source }) => {
    const about = aboutSource(source);
    return Object.entries(about.columns)
      .filter(([, kind]) => kinds.includes(kind))
      .map(([column, kind]) => ({
        label: `${about.name ?? id}: ${column} (${kind})`,
        value: keyOf({ dataset: id, column }),
        ref: { dataset: id, column },
      }));
  });
}

/** A select over `items`, labelled; `value` not among them (a column since removed) shows as missing. */
function Choice<T extends string>({
  label,
  items,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  items: ReadonlyArray<Item<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const all = items.some((item) => item.value === value)
    ? [...items]
    : [...items, { label: "A column no longer loaded", value }];
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select<T>
        disabled={disabled}
        items={all}
        onValueChange={(next) => next !== null && onChange(next)}
        value={value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {all.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** A pick that's either one of `fixed` or a column, as a select: its fixed items, then the columns. */
function ColumnChoice<P extends { by: string }>({
  label,
  fixed,
  columns,
  value,
  onChange,
}: {
  label: string;
  fixed: ReadonlyArray<{ label: string; pick: P }>;
  columns: ReadonlyArray<Item<string> & { ref: ColumnRef }>;
  value: P | { by: "column"; column: ColumnRef };
  onChange: (pick: P | { by: "column"; column: ColumnRef }) => void;
}) {
  const items = [
    ...fixed.map(({ label: name, pick }) => ({ label: name, value: pick.by })),
    ...columns,
  ];
  return (
    <Choice
      items={items}
      label={label}
      onChange={(key) => {
        const pick = fixed.find((f) => f.pick.by === key)?.pick;
        const column = columns.find((c) => c.value === key)?.ref;
        if (pick) {
          onChange(pick);
        } else if (column) {
          onChange({ by: "column", column });
        }
      }}
      value={"column" in value ? keyOf(value.column) : value.by}
    />
  );
}

/** The trace options: how it looks, what colours, groups and orders the phones, and how far back. */
function TracesFields({
  display,
  inputs,
  onChange,
}: {
  display: Traces;
  inputs: ReadonlyArray<DataInput>;
  onChange: (display: Traces) => void;
}) {
  const traces = (patch: Partial<TracesSettings>) =>
    onChange({ ...display, traces: { ...display.traces, ...patch } });
  const labels = columnItems(inputs, ["label"]);
  const labelsAndNumbers = columnItems(inputs, ["label", "number"]);
  return (
    <div className="flex flex-col gap-3">
      <Choice
        items={VIEWS}
        label="View"
        onChange={(view) => traces({ view })}
        value={display.traces.view}
      />
      <Choice
        items={GEOMETRIES}
        label="Geometry"
        onChange={(geometry) => traces({ geometry })}
        value={display.traces.geometry}
      />
      <ColumnChoice<Exclude<ColorBy, { by: "column" }>>
        columns={labelsAndNumbers}
        fixed={[
          { label: "Valence", pick: { by: "valence" } },
          { label: "Group (live)", pick: { by: "group" } },
        ]}
        label="Colour by"
        onChange={(colorBy) => onChange({ ...display, colorBy })}
        value={display.colorBy}
      />
      <ColumnChoice<Exclude<GroupBy, { by: "column" }>>
        columns={labels}
        fixed={[{ label: "Group (live)", pick: { by: "leiden" } }]}
        label="Group by"
        onChange={(groupBy) => onChange({ ...display, groupBy })}
        value={display.groupBy}
      />
      <ColumnChoice<Exclude<OrderBy, { by: "column" }>>
        columns={labelsAndNumbers}
        fixed={[{ label: "Arrival", pick: { by: "arrival" } }]}
        label="Order by"
        onChange={(orderBy) => onChange({ ...display, orderBy })}
        value={display.orderBy}
      />
      <Choice
        items={TRAIL_SECONDS.map((s) => ({ label: `${s} s`, value: String(s) }))}
        label="Trail"
        onChange={(s) => traces({ trailSeconds: Number(s) })}
        value={String(display.traces.trailSeconds)}
      />
      {inputs.length === 0 && (
        <p className="text-muted-foreground">
          {"Load data in the demo's Data pane to colour, group or order by a column."}
        </p>
      )}
    </div>
  );
}

/** How a dot's colour runs from 0 out to each end. */
const EASINGS: Array<Item<ValenceEasing>> = [
  { label: "Eased (a clear hue at a small valence)", value: "eased" },
  { label: "Linear (full colour only at ±1)", value: "linear" },
];

/**
 * The dots' colour easing, then a slider per knob of the neighbourhoods physics, each applied on
 * release, and a reset of the knobs to their defaults.
 */
function NeighbourhoodsFields({
  display,
  onChange,
}: {
  display: Neighbourhoods;
  onChange: (display: Neighbourhoods) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Choice
        items={EASINGS}
        label="Colour easing"
        onChange={(easing) => onChange({ ...display, easing })}
        value={display.easing}
      />
      {KNOB_KEYS.map((key) => (
        <SliderField
          key={key}
          label={KNOBS[key].label}
          max={KNOBS[key].max}
          min={KNOBS[key].min}
          onChange={(value) =>
            onChange({ ...display, tuning: { ...display.tuning, [key]: value } })
          }
          step={KNOBS[key].step}
          value={display.tuning[key]}
        />
      ))}
      <Button
        className="self-start"
        onClick={() => onChange({ ...display, tuning: DEFAULT_TUNING })}
        variant="outline"
      >
        Reset to defaults
      </Button>
    </div>
  );
}

/** Each display's options' title and description; bars have none. */
const OPTIONS = {
  traces: { title: "Traces", about: "How the front draws each phone’s valence." },
  neighbourhoods: {
    title: "Neighbourhoods",
    about: "How each phone’s dot is pulled towards like valences and pushed from unlike ones.",
  },
} satisfies Record<Tuned["kind"], { title: string; about: string }>;

/** A gear before the front's select, opening the shown display's options in a dialog. Bars have none, so the gear is off. */
function DisplayOptions({
  display,
  inputs,
  onChange,
}: {
  display: FrontDisplay;
  inputs: ReadonlyArray<DataInput>;
  onChange: (display: Tuned) => void;
}) {
  const frame = useEmceeFrame();
  const options = display.kind === "bars" ? null : OPTIONS[display.kind];
  return (
    <Dialog container={frame ?? undefined} modal="trap-focus">
      <DialogTrigger
        disabled={options === null}
        render={
          <Button aria-label="Front options" size="icon" title="Front options" variant="outline" />
        }
      >
        <SettingsIcon />
      </DialogTrigger>
      <DialogContent className="grid-rows-[auto_1fr]" contained={frame !== null}>
        <DialogHeader>
          <DialogTitle>{options?.title}</DialogTitle>
          <DialogDescription>{options?.about}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-3 overflow-auto text-sm">
          {display.kind === "traces" && (
            <TracesFields display={display} inputs={inputs} onChange={onChange} />
          )}
          {display.kind === "neighbourhoods" && (
            <NeighbourhoodsFields display={display} onChange={onChange} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A stored traces display, and nothing else. */
function parseTraces(value: unknown): Traces | null {
  const parsed = FrontDisplaySchema.safeParse(value);
  return parsed.success && parsed.data.kind === "traces" ? parsed.data : null;
}

/** A stored neighbourhoods display, and nothing else. */
function parseNeighbourhoods(value: unknown): Neighbourhoods | null {
  const parsed = FrontDisplaySchema.safeParse(value);
  return parsed.success && parsed.data.kind === "neighbourhoods" ? parsed.data : null;
}

/** Saves `dataset` as `<name>.json`. */
function download(name: string, dataset: Dataset) {
  const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}

/** Downloads the room's live groups and their kNN graph as a dataset, for matchmaking to import. */
function ExportGroups({ streams }: { streams: Streams }) {
  const ids = usePhones(streams).map((phone) => phone.id);
  const clusters = useClusters(streams);
  const grouped = ids.filter((id) => clusters.has(id)).length;
  return (
    <div className="flex flex-col gap-1">
      <Button
        className="self-start"
        disabled={grouped === 0}
        onClick={() => download("valence-groups", groupsDataset(ids, clusters))}
        variant="outline"
      >
        <DownloadIcon />
        Export groups
      </Button>
      <p className="text-muted-foreground">
        {grouped === 0
          ? "Phones get a group once they've sent a valence."
          : `A dataset of ${ids.length} phones' groups, as of now, with who neighbours whom.`}
      </p>
    </div>
  );
}

/**
 * The emcee's Front tool: whether the front shows bars, traces or neighbourhoods, their options
 * behind the gear, and an export of the room's live groups. It applies at once. Switching back to
 * traces or neighbourhoods brings back the options last used in this tab.
 */
export function FrontTool({
  view,
  act,
  streams,
}: {
  view: EmceeView;
  act: (action: EmceeAction) => void;
  streams: Streams;
}) {
  const [traces, setTraces] = useSessionState("valence:front:traces", parseTraces, DEFAULT_TRACES);
  const [neighbourhoods, setNeighbourhoods] = useSessionState(
    "valence:front:neighbourhoods",
    parseNeighbourhoods,
    DEFAULT_NEIGHBOURHOODS,
  );
  const last = { bars: { kind: "bars" }, traces, neighbourhoods } satisfies {
    [K in FrontDisplay["kind"]]: Extract<FrontDisplay, { kind: K }>;
  };
  const show = (front: FrontDisplay) => {
    if (front.kind === "traces") {
      setTraces(front);
    } else if (front.kind === "neighbourhoods") {
      setNeighbourhoods(front);
    }
    act({ type: "show", front });
  };
  const id = useId();
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Field>
        <FieldLabel htmlFor={id}>Front shows</FieldLabel>
        <div className="flex items-center gap-2">
          <DisplayOptions display={view.front} inputs={view.inputs} onChange={show} />
          <Select<FrontDisplay["kind"]>
            items={SHOWS}
            onValueChange={(kind) => kind !== null && kind !== view.front.kind && show(last[kind])}
            value={view.front.kind}
          >
            <SelectTrigger className="w-full" data-testid="front-shows" id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SHOWS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Field>
      <ExportGroups streams={streams} />
    </div>
  );
}
