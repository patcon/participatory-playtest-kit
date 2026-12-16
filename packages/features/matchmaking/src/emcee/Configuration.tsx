import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Switch } from "@workspace/ui/components/switch";
import { CUE_TYPE_IDS, CUE_TYPES, SENSE_NAMES } from "../cues/cueTypes.ts";
import type { CueSense, CueTypeId } from "../cues/cueTypes.ts";
import type { EmceeAction, RoomSnapshot } from "../feature.ts";
import type { Algorithm } from "../matching/match.ts";

/** A cue by name and how many groups it can tell apart: "Colour (12)". */
function labelOf(id: CueTypeId): string {
  const { name, maxDistinct } = CUE_TYPES[id];
  return `${name} (${Number.isFinite(maxDistinct) ? maxDistinct : "no limit"})`;
}

const CUE_ITEMS = CUE_TYPE_IDS.map((id) => ({ label: labelOf(id), value: id })).toSorted((a, b) =>
  a.label.localeCompare(b.label),
);

const SENSES: ReadonlyArray<CueSense> = ["audio", "visual", "haptic"];

const ALGORITHM_ITEMS = [
  { label: "Random", value: "random", disabled: false },
  { label: "Perspective Diversity (Max)", value: "max", disabled: true },
  { label: "Perspective Diversity (Min)", value: "min", disabled: true },
];

/** The algorithm's item: random, or diversity by its aim. */
const itemOf = (algorithm: Algorithm) => (algorithm.by === "random" ? "random" : algorithm.aim);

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
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Field>
        <FieldLabel htmlFor={algorithmId}>Matching algorithm</FieldLabel>
        <Select items={ALGORITHM_ITEMS} value={itemOf(config.algorithm)}>
          <SelectTrigger className="w-full" id={algorithmId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALGORITHM_ITEMS.map((item) => (
              <SelectItem disabled={item.disabled} key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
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
