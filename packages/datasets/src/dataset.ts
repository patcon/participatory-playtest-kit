import { z } from "zod";

/**
 * One value per person, lined up with `Dataset.ids`. A `label` stores each person's index into
 * `levels`, with -1 for missing; `ordered` says whether the levels have a rank. A `vector` has `dims`
 * numbers per person; `geo` marks a [latitude, longitude] pair.
 */
export type Column =
  | { kind: "label"; levels: Array<string>; ordered: boolean; codes: Array<number> }
  | { kind: "number"; values: Array<number | null> }
  | { kind: "vector"; dims: number; values: Array<Array<number> | null>; geo?: true };

export type ColumnKind = Column["kind"];

/**
 * Weighted edges between a dataset's rows, as AnnData's `obsp`: edge `k` runs from row `i[k]` to row
 * `j[k]` of `ids` with weight `weight[k]`, each pair at most once. A graph has a direction, so one
 * without, such as scanpy's kNN connectivities, lists each pair both ways.
 */
export interface Graph {
  i: Array<number>;
  j: Array<number>;
  weight: Array<number>;
}

/**
 * What one activity produced: a row per participant in `ids`, any number of columns lined up with
 * them, and any number of graphs between them.
 */
export interface Dataset {
  /** The activity that produced it, such as "Opinion survey (mock)". */
  producedBy: string;
  ids: Array<string>;
  columns: Record<string, Column>;
  graphs?: Record<string, Graph>;
}

const ColumnSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("label"),
    levels: z.array(z.string()),
    ordered: z.boolean(),
    codes: z.array(z.int().min(-1)),
  }),
  z.object({ kind: z.literal("number"), values: z.array(z.number().nullable()) }),
  z.object({
    kind: z.literal("vector"),
    dims: z.int().min(1),
    values: z.array(z.array(z.number()).nullable()),
    geo: z.literal(true).optional(),
  }),
]);

function lengthOf(column: Column): number {
  return column.kind === "label" ? column.codes.length : column.values.length;
}

/** Where a column breaks its own shape: a length that isn't the ids', a code past its levels, a vector of the wrong size. */
function problemOf(column: Column, rows: number): string | null {
  if (lengthOf(column) !== rows) {
    return `has ${lengthOf(column)} rows, not ${rows}`;
  }
  if (column.kind === "label" && column.codes.some((code) => code >= column.levels.length)) {
    return `has a code past its ${column.levels.length} levels`;
  }
  if (
    column.kind === "vector" &&
    column.values.some((v) => v !== null && v.length !== column.dims)
  ) {
    return `has a vector that isn't ${column.dims} long`;
  }
  return null;
}

const GraphSchema = z.object({
  i: z.array(z.int().min(0)),
  j: z.array(z.int().min(0)),
  weight: z.array(z.number()),
});

/** Where a graph breaks its own shape: lists of different lengths, an end past the rows, a pair given twice. */
function graphProblemOf({ i, j, weight }: Graph, rows: number): string | null {
  if (j.length !== i.length || weight.length !== i.length) {
    return `has ${i.length} i, ${j.length} j and ${weight.length} weights, not one of each per edge`;
  }
  const seen = new Set<number>();
  for (const [k, from] of i.entries()) {
    const to = j[k] ?? 0;
    if (from >= rows || to >= rows) {
      return `has an edge from row ${from} to row ${to}, past its ${rows} rows`;
    }
    if (seen.has(from * rows + to)) {
      return `has the edge from row ${from} to row ${to} twice`;
    }
    seen.add(from * rows + to);
  }
  return null;
}

/** A `Dataset` from outside, such as an imported file or an emcee's action: every column and graph checked against `ids`. */
export const DatasetSchema = z
  .object({
    producedBy: z.string(),
    ids: z.array(z.string()),
    columns: z.record(z.string(), ColumnSchema),
    graphs: z.record(z.string(), GraphSchema).optional(),
  })
  .superRefine((dataset, ctx) => {
    for (const [name, column] of Object.entries(dataset.columns)) {
      const problem = problemOf(column, dataset.ids.length);
      if (problem !== null) {
        ctx.addIssue({
          code: "custom",
          message: `Column ${name} ${problem}.`,
          path: ["columns", name],
        });
      }
    }
    for (const [name, graph] of Object.entries(dataset.graphs ?? {})) {
      const problem = graphProblemOf(graph, dataset.ids.length);
      if (problem !== null) {
        ctx.addIssue({
          code: "custom",
          message: `Graph ${name} ${problem}.`,
          path: ["graphs", name],
        });
      }
    }
  }) satisfies z.ZodType<Dataset>;

/**
 * `json` as a `Dataset`, or the first thing wrong with it, led by where in it that is, such as
 * "columns.upbringing.codes: Invalid input: expected array, received undefined".
 */
export function parseDataset(json: unknown): { dataset: Dataset } | { error: string } {
  const parsed = DatasetSchema.safeParse(json);
  if (parsed.success) {
    return { dataset: parsed.data };
  }
  const issue = parsed.error.issues[0];
  const where = issue?.path.join(".") ?? "";
  return { error: `${where ? `${where}: ` : ""}${issue?.message ?? "Not a dataset."}` };
}

function pick<T>(values: ReadonlyArray<T>, rows: ReadonlyArray<number>, missing: T): Array<T> {
  return rows.map((row) => (row === -1 ? missing : (values[row] ?? missing)));
}

function pickColumn(column: Column, rows: ReadonlyArray<number>): Column {
  switch (column.kind) {
    case "label":
      return { ...column, codes: pick(column.codes, rows, -1) };
    case "number":
      return { ...column, values: pick(column.values, rows, null) };
    case "vector":
      return { ...column, values: pick(column.values, rows, null) };
  }
}

/** `graph`'s edges between the picked `rows`, renumbered to their place among them. */
function pickGraph(graph: Graph, rows: ReadonlyArray<number>): Graph {
  const placesOf = new Map<number, Array<number>>();
  rows.forEach((row, place) => {
    if (row !== -1) {
      placesOf.set(row, [...(placesOf.get(row) ?? []), place]);
    }
  });
  const picked: Graph = { i: [], j: [], weight: [] };
  graph.i.forEach((from, k) => {
    for (const i of placesOf.get(from) ?? []) {
      for (const j of placesOf.get(graph.j[k] ?? -1) ?? []) {
        picked.i.push(i);
        picked.j.push(j);
        picked.weight.push(graph.weight[k] ?? 0);
      }
    }
  });
  return picked;
}

/**
 * `dataset`'s rows for `ids`, in that order. An id it has no row for gets missing values, and a
 * graph keeps the edges between rows it kept.
 */
export function rowsFor(dataset: Dataset, ids: ReadonlyArray<string>): Dataset {
  const rowOf = new Map(dataset.ids.map((id, row) => [id, row]));
  const rows = ids.map((id) => rowOf.get(id) ?? -1);
  const picked: Dataset = {
    producedBy: dataset.producedBy,
    ids: [...ids],
    columns: Object.fromEntries(
      Object.entries(dataset.columns).map(([name, column]) => [name, pickColumn(column, rows)]),
    ),
  };
  if (dataset.graphs) {
    picked.graphs = Object.fromEntries(
      Object.entries(dataset.graphs).map(([name, graph]) => [name, pickGraph(graph, rows)]),
    );
  }
  return picked;
}
