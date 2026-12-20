import { useId } from "react";
import { aboutSource } from "@workspace/datasets";
import type { ColumnRef } from "@workspace/datasets";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import type { EmceeAction, RoomSnapshot } from "../feature.ts";
import { DataLegend } from "@workspace/ui/components/data-legend";
import { frontColours } from "../front/frontColours.ts";

const NONE = "none";

/** A column's item value. JSON, so no input id or column name can run into another, or into `NONE`. */
const keyOf = ({ dataset, column }: ColumnRef) => JSON.stringify([dataset, column]);

/**
 * The emcee's Front tool: which data column colours the front's dots, from every column of every
 * input, with the legend the front shows. It applies at once.
 */
export function FrontPanel({
  snapshot,
  act,
}: {
  snapshot: RoomSnapshot;
  act: (action: EmceeAction) => void;
}) {
  const colourId = useId();
  const { config, inputs } = snapshot;
  const groups = inputs.map(({ id, source }) => {
    const about = aboutSource(source);
    const name = about.name ?? id;
    return {
      id,
      name,
      columns: Object.entries(about.columns).map(([column, kind]) => ({
        ref: { dataset: id, column },
        label: `${column} (${kind})`,
        value: keyOf({ dataset: id, column }),
      })),
    };
  });
  const columns = groups.flatMap((group) => group.columns);
  const items = [
    { label: "None", value: NONE },
    ...groups.flatMap((group) =>
      group.columns.map(({ label, value }) => ({ label: `${group.name}: ${label}`, value })),
    ),
  ];
  const picked = config.frontColour ? keyOf(config.frontColour) : NONE;
  const value = columns.find((c) => c.value === picked)?.value ?? NONE;
  const colours = frontColours(snapshot);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Field>
        <FieldLabel htmlFor={colourId}>Colour people by</FieldLabel>
        <Select<string>
          disabled={inputs.length === 0}
          items={items}
          onValueChange={(next) =>
            next !== null &&
            act({
              type: "config",
              config: {
                ...config,
                frontColour: columns.find((c) => c.value === next)?.ref ?? null,
              },
            })
          }
          value={value}
        >
          <SelectTrigger className="w-full" id={colourId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>None</SelectItem>
            {groups.map((group) => (
              <SelectGroup key={group.id}>
                <SelectSeparator />
                <SelectLabel>{group.name}</SelectLabel>
                {group.columns.map((column) => (
                  <SelectItem key={column.value} value={column.value}>
                    {column.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {inputs.length === 0 && (
        <p className="text-muted-foreground">
          {"No data loaded. Add some in the demo's Data pane."}
        </p>
      )}
      {colours && <DataLegend colours={colours} />}
      <p className="text-muted-foreground">Changes show on the front at once.</p>
    </div>
  );
}
