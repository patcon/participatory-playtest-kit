import { datasetOf } from "@workspace/datasets";
import type { ColumnRef, DataInput } from "@workspace/datasets";
import { dataColours, hexToRgb, levelColour, MISSING } from "@workspace/ui/lib/data-colours";
import type { DataColours } from "@workspace/ui/lib/data-colours";
import type { Cursor, Edge, RGB } from "@workspace/valence-traces";
import type { FrontDisplay } from "../display.ts";
import type { Cluster } from "../feature.ts";
import { valenceRgb } from "../remote/lib/valenceColor.ts";
import type { PhoneRow } from "./phoneSummary.ts";

type Traces = Extract<FrontDisplay, { kind: "traces" }>;

/** What the visualiser draws, and the legend for a column's colours when the cursors wear them. */
export interface TraceScene {
  cursors: Array<Cursor>;
  edges: Array<Edge>;
  legend: DataColours | null;
}

/**
 * Each of `ids`' value in `ref`'s column as a number to sort or group by: a label's code, or the
 * number; null for none, or for a column the room doesn't have.
 */
export function columnValues(
  inputs: ReadonlyArray<DataInput>,
  ref: ColumnRef,
  ids: ReadonlyArray<string>,
): Array<number | null> {
  const input = inputs.find(({ id }) => id === ref.dataset);
  const dataset = input && datasetOf(input.source, ids);
  const column =
    dataset && Object.hasOwn(dataset.columns, ref.column) && dataset.columns[ref.column];
  if (!column) {
    return ids.map(() => null);
  }
  switch (column.kind) {
    case "label":
      return column.codes.map((code) => (code === -1 ? null : code));
    case "number":
      return column.values;
    case "vector":
      return ids.map(() => null);
  }
}

/** Each phone's slot: in arrival order, or by the column's value, those without one last. */
function slotsOf(
  ids: ReadonlyArray<string>,
  orderBy: Traces["orderBy"],
  inputs: ReadonlyArray<DataInput>,
): Array<number> {
  if (orderBy.by === "arrival") {
    return ids.map((_, i) => i);
  }
  const values = columnValues(inputs, orderBy.column, ids);
  const order = ids
    .map((_, i) => i)
    .toSorted((a, b) => (values[a] ?? Infinity) - (values[b] ?? Infinity) || a - b);
  const slots = new Array<number>(ids.length);
  order.forEach((i, slot) => {
    slots[i] = slot;
  });
  return slots;
}

/** Each phone's group for the particle forces; a phone without one is alone in its own. */
function groupsOf(
  ids: ReadonlyArray<string>,
  groupBy: Traces["groupBy"],
  clusters: ReadonlyMap<string, Cluster>,
  inputs: ReadonlyArray<DataInput>,
): Array<number> {
  const groups =
    groupBy.by === "leiden"
      ? ids.map((id) => clusters.get(id)?.group ?? null)
      : columnValues(inputs, groupBy.column, ids);
  return groups.map((group, i) => group ?? -1 - i);
}

/** Each phone's own colour as a CSS colour, or none to take its valence's, and the legend for a column's. */
interface CursorColours {
  colours: Array<string | undefined>;
  legend: DataColours | null;
}

function coloursOf(
  ids: ReadonlyArray<string>,
  colorBy: Traces["colorBy"],
  clusters: ReadonlyMap<string, Cluster>,
  inputs: ReadonlyArray<DataInput>,
): CursorColours {
  switch (colorBy.by) {
    case "valence":
      return { colours: ids.map(() => undefined), legend: null };
    case "group":
      return {
        colours: ids.map((id) => {
          const group = clusters.get(id)?.group;
          return group === undefined ? MISSING : levelColour(group);
        }),
        legend: null,
      };
    case "column": {
      const legend = dataColours(inputs, colorBy.column, ids);
      return { colours: ids.map((id) => legend?.fills.get(id) ?? MISSING), legend };
    }
  }
}

/** The kNN graph's edges among `ids`, each pair once. */
function edgesOf(ids: ReadonlyArray<string>, clusters: ReadonlyMap<string, Cluster>): Array<Edge> {
  const here = new Set(ids);
  return ids.flatMap((from) =>
    (clusters.get(from)?.neighbours ?? []).flatMap(([to, weight]) =>
      here.has(to) && from < to ? [{ from, to, weight }] : [],
    ),
  );
}

/**
 * The cursors, edges and legend for `phones` (in arrival order) as `display` asks: slots by arrival
 * or a column, groups the room's or a label's, colours none (valence), the group's or a column's,
 * and an idle phone's the idle yellow whatever it's coloured by.
 */
export function traceScene({
  phones,
  clusters,
  display,
  inputs,
}: {
  phones: ReadonlyArray<PhoneRow>;
  clusters: ReadonlyMap<string, Cluster>;
  display: Traces;
  inputs: ReadonlyArray<DataInput>;
}): TraceScene {
  const ids = phones.map((phone) => phone.id);
  const slots = slotsOf(ids, display.orderBy, inputs);
  const groups = groupsOf(ids, display.groupBy, clusters, inputs);
  const { colours, legend } = coloursOf(ids, display.colorBy, clusters, inputs);
  const cursors = phones.map(({ id, activity }, i): Cursor => {
    const colour = colours[i];
    const color: RGB | undefined =
      activity === "idle"
        ? valenceRgb(null, { idle: true })
        : colour === undefined
          ? undefined
          : hexToRgb(colour);
    return { id, slot: slots[i], group: groups[i], color };
  });
  return { cursors, edges: edgesOf(ids, clusters), legend };
}
