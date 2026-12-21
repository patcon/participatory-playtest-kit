import { ColumnRefSchema } from "@workspace/datasets";
import type { ColumnRef, DataInput } from "@workspace/datasets";
import { DEFAULT_TRACES_SETTINGS, TracesSettingsSchema } from "@workspace/valence-traces/settings";
import type { GeoMode, TracesSettings, ViewMode } from "@workspace/valence-traces/settings";
import { z } from "zod";
import { DEFAULT_TUNING, TuningSchema } from "./tuning.ts";
import type { Tuning } from "./tuning.ts";
import type { ValenceEasing } from "./remote/lib/valenceColor.ts";

/** Which phones cohere in the particle geometry: the room's live groups, or a label column's levels. */
export type GroupBy = { by: "leiden" } | { by: "column"; column: ColumnRef };
/** Each phone's slot in the chord geometries: when it arrived, or by a label's level or a number. */
export type OrderBy = { by: "arrival" } | { by: "column"; column: ColumnRef };
/** Each phone's own colour: none (elements take their valence's), its live group's, or a column's. */
export type ColorBy = { by: "valence" } | { by: "group" } | { by: "column"; column: ColumnRef };

/**
 * What the front shows: a bar per phone, each phone's valence as a trace, or each phone as a dot
 * among those of like valence (its neighbourhood), with their options.
 */
export type FrontDisplay =
  | { kind: "bars" }
  | { kind: "neighbourhoods"; tuning: Tuning; easing: ValenceEasing }
  | {
      kind: "traces";
      traces: TracesSettings;
      groupBy: GroupBy;
      orderBy: OrderBy;
      colorBy: ColorBy;
    };

const byColumn = z.object({ by: z.literal("column"), column: ColumnRefSchema });

export const FrontDisplaySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("bars") }),
  z.object({
    kind: z.literal("neighbourhoods"),
    tuning: TuningSchema,
    easing: z.enum(["eased", "linear"]),
  }),
  z.object({
    kind: z.literal("traces"),
    traces: TracesSettingsSchema,
    groupBy: z.discriminatedUnion("by", [z.object({ by: z.literal("leiden") }), byColumn]),
    orderBy: z.discriminatedUnion("by", [z.object({ by: z.literal("arrival") }), byColumn]),
    colorBy: z.discriminatedUnion("by", [
      z.object({ by: z.literal("valence") }),
      z.object({ by: z.literal("group") }),
      byColumn,
    ]),
  }),
]) satisfies z.ZodType<FrontDisplay>;

export const DEFAULT_DISPLAY: FrontDisplay = { kind: "bars" };

/** Neighbourhoods as the emcee first picks them: the sketch's physics, in the app's eased colours. */
export const DEFAULT_NEIGHBOURHOODS: Extract<FrontDisplay, { kind: "neighbourhoods" }> = {
  kind: "neighbourhoods",
  tuning: DEFAULT_TUNING,
  easing: "eased",
};

/** Traces as the emcee first picks them: v4.0's settings, grouped by the room, by arrival, coloured by valence. */
export const DEFAULT_TRACES: Extract<FrontDisplay, { kind: "traces" }> = {
  kind: "traces",
  traces: DEFAULT_TRACES_SETTINGS,
  groupBy: { by: "leiden" },
  orderBy: { by: "arrival" },
  colorBy: { by: "valence" },
};

/**
 * Each view, named for what it shows: everyone's valence now (face on), each one's over time (side
 * on, a time series), and both in 3D. Now, then 3D, then over time: in the order the emcee's select lists them and the front's
 * button steps through them.
 */
export const VIEWS: ReadonlyArray<{ label: string; value: ViewMode }> = [
  { label: "Now", value: "2d" },
  { label: "Both (3D)", value: "3d" },
  { label: "Over time", value: "2d-ts" },
];

/** Each geometry, in the order the emcee's select lists them and the front's button steps through them. */
export const GEOMETRIES: ReadonlyArray<{ label: string; value: GeoMode }> = [
  { label: "Parallel", value: "parallel" },
  { label: "Linear", value: "linear" },
  { label: "Diametric", value: "diametric" },
  { label: "Radial", value: "radial" },
  { label: "Particles", value: "particle" },
];

/** The columns `display` reads, to group, order or colour by. */
export function columnsOf(display: FrontDisplay): Array<ColumnRef> {
  if (display.kind !== "traces") {
    return [];
  }
  return [display.groupBy, display.orderBy, display.colorBy].flatMap((pick) =>
    pick.by === "column" ? [pick.column] : [],
  );
}

/** Of `inputs`, those `display` reads a column of: all the front needs of them. */
export function inputsFor(
  display: FrontDisplay,
  inputs: ReadonlyArray<DataInput>,
): Array<DataInput> {
  const read = new Set(columnsOf(display).map((column) => column.dataset));
  return inputs.filter((input) => read.has(input.id));
}
