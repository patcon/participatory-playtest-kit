import { useId } from "react";
import { aboutSource } from "@workspace/datasets";
import type { ColumnRef, DataInput } from "@workspace/datasets";
import { SettingsIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Checkbox } from "@workspace/ui/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/shadcn/dialog";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import { useEmceeFrame } from "@workspace/ui/components/emcee-layout";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import { CUE_TYPE_IDS, CUE_TYPES, SENSE_NAMES } from "../cues/cueTypes.ts";
import type { CueSense, CueTypeId } from "../cues/cueTypes.ts";
import type { EmceeAction, RoomSnapshot } from "../feature.ts";
import type { Aim, Algorithm } from "../matching/match.ts";

/** A cue by name and how many groups it can tell apart: "Colour (12)". */
function labelOf(id: CueTypeId): string {
  const { name, maxDistinct } = CUE_TYPES[id];
  return `${name} (${Number.isFinite(maxDistinct) ? maxDistinct : "no limit"})`;
}

const CUE_ITEMS = CUE_TYPE_IDS.map((id) => ({ label: labelOf(id), value: id })).toSorted((a, b) =>
  a.label.localeCompare(b.label),
);

const SENSES: ReadonlyArray<CueSense> = ["audio", "visual", "haptic"];

type AlgorithmItem = "random" | Aim;

const ALGORITHM_ITEMS: Array<{ label: string; value: AlgorithmItem }> = [
  { label: "Random", value: "random" },
  { label: "Perspective Diversity (Max)", value: "max" },
  { label: "Perspective Diversity (Min)", value: "min" },
];

/** The algorithm's item: random, or diversity by its aim. */
const itemOf = (algorithm: Algorithm): AlgorithmItem =>
  algorithm.by === "random" ? "random" : algorithm.aim;

/** The algorithm's name, as its item shows it. */
export function algorithmLabel(algorithm: Algorithm): string {
  return ALGORITHM_ITEMS.find((item) => item.value === itemOf(algorithm))?.label ?? "";
}

/** Every column of every input, as diversity starts out reading. */
function allFields(inputs: ReadonlyArray<DataInput>): Array<ColumnRef> {
  return inputs.flatMap(({ id, source }) =>
    Object.keys(aboutSource(source).columns).map((column) => ({ dataset: id, column })),
  );
}

/**
 * The algorithm an item picks, keeping the fields already picked when only the aim changes. Diversity
 * with none picked starts with every field of `inputs`, so it reads something until the emcee narrows it.
 */
function algorithmFor(
  item: AlgorithmItem,
  current: Algorithm,
  inputs: ReadonlyArray<DataInput>,
): Algorithm {
  if (item === "random") {
    return { by: "random" };
  }
  const kept = current.by === "diversity" ? current.fields : [];
  return { by: "diversity", aim: item, fields: kept.length > 0 ? kept : allFields(inputs) };
}

const sameRef = (a: ColumnRef, b: ColumnRef) => a.dataset === b.dataset && a.column === b.column;

/** A checkbox for every column of every input, grouped by input, for the fields diversity reads. */
function FieldPicker({
  inputs,
  fields,
  onChange,
}: {
  inputs: ReadonlyArray<DataInput>;
  fields: ReadonlyArray<ColumnRef>;
  onChange: (fields: Array<ColumnRef>) => void;
}) {
  return inputs.map(({ id, source }) => {
    const about = aboutSource(source);
    const name = about.name ?? id;
    return (
      <FieldSet className="gap-1.5" key={id}>
        <FieldLegend className="mb-0" variant="label">
          {name}
        </FieldLegend>
        {Object.entries(about.columns).map(([column, kind]) => {
          const ref = { dataset: id, column };
          const checked = fields.some((field) => sameRef(field, ref));
          return (
            <label className="flex items-center gap-2" key={column}>
              <Checkbox
                checked={checked}
                onCheckedChange={(on) =>
                  onChange(
                    on === true ? [...fields, ref] : fields.filter((field) => !sameRef(field, ref)),
                  )
                }
              />
              {column}
              <span className="text-muted-foreground">{kind}</span>
              <span className="sr-only">in {name}</span>
            </label>
          );
        })}
      </FieldSet>
    );
  });
}

/** The picked fields by column name, or that there are none yet. */
function readsLine(fields: ReadonlyArray<ColumnRef>): string {
  return fields.length === 0
    ? "Reads no data yet: pick some with the gear."
    : `Reads ${fields.map(({ column }) => column).join(", ")}.`;
}

/**
 * A gear before the algorithm's select, opening its options in a dialog: for diversity, the data
 * fields it reads. Random has none, so the gear is off.
 */
function AlgorithmOptions({
  algorithm,
  inputs,
  onFields,
}: {
  algorithm: Algorithm;
  inputs: ReadonlyArray<DataInput>;
  onFields: (fields: Array<ColumnRef>) => void;
}) {
  const frame = useEmceeFrame();
  return (
    <Dialog container={frame ?? undefined} modal="trap-focus">
      <DialogTrigger
        disabled={algorithm.by !== "diversity"}
        render={
          <Button
            aria-label="Algorithm options"
            size="icon"
            title="Algorithm options"
            variant="outline"
          />
        }
      >
        <SettingsIcon />
      </DialogTrigger>
      <DialogContent className="grid-rows-[auto_1fr]" contained={frame !== null}>
        <DialogHeader>
          <DialogTitle>{algorithmLabel(algorithm)}</DialogTitle>
          <DialogDescription>The data fields it spreads groups by.</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-3 overflow-auto">
          {algorithm.by === "diversity" && (
            <FieldPicker fields={algorithm.fields} inputs={inputs} onChange={onFields} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The emcee's Configuration tool: how the next round is matched and cued, and whether phones show
 * the found count. How the room divides is set on the emcee's screen.
 */
export function Configuration({
  snapshot,
  act,
}: {
  snapshot: RoomSnapshot;
  act: (action: EmceeAction) => void;
}) {
  const algorithmId = useId();
  const cueId = useId();
  const foundId = useId();
  const { config } = snapshot;
  const { algorithm } = config;
  const noData = snapshot.inputs.length === 0;
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Field>
        <FieldLabel htmlFor={algorithmId}>Matching algorithm</FieldLabel>
        <div className="flex items-center gap-2">
          <AlgorithmOptions
            algorithm={algorithm}
            inputs={snapshot.inputs}
            onFields={(fields) =>
              algorithm.by === "diversity" &&
              act({ type: "config", config: { ...config, algorithm: { ...algorithm, fields } } })
            }
          />
          <Select<AlgorithmItem>
            items={ALGORITHM_ITEMS}
            onValueChange={(item) =>
              item !== null &&
              act({
                type: "config",
                config: { ...config, algorithm: algorithmFor(item, algorithm, snapshot.inputs) },
              })
            }
            value={itemOf(algorithm)}
          >
            <SelectTrigger className="w-full" id={algorithmId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALGORITHM_ITEMS.map((item) => (
                <SelectItem
                  disabled={item.value !== "random" && noData}
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Field>
      {noData && (
        <p className="text-muted-foreground">
          {"No data loaded. Add some in the demo's Data pane."}
        </p>
      )}
      {algorithm.by === "diversity" && (
        <p className="text-muted-foreground">{readsLine(algorithm.fields)}</p>
      )}
      <Field>
        <FieldLabel htmlFor={cueId}>Cue (max groups)</FieldLabel>
        <Select<CueTypeId>
          items={CUE_ITEMS}
          onValueChange={(cue) =>
            cue !== null && act({ type: "config", config: { ...config, cue } })
          }
          value={config.cue}
        >
          <SelectTrigger className="w-full" data-testid="cue-select" id={cueId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SENSES.map((sense) => (
              <SelectGroup key={sense}>
                <SelectLabel>{SENSE_NAMES[sense]}</SelectLabel>
                {CUE_ITEMS.filter(({ value }) => CUE_TYPES[value].sense === sense).map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <p className="text-muted-foreground">Changes made during a round apply to the next one.</p>
      <label className="flex items-center gap-2" htmlFor={foundId}>
        <Switch
          checked={!config.showFoundCount}
          id={foundId}
          onCheckedChange={(hide) =>
            act({ type: "config", config: { ...config, showFoundCount: !hide } })
          }
        />
        Hide found count from participants
      </label>
    </div>
  );
}
