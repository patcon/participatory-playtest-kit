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

/** What one activity produced: a row per participant in `ids`, and any number of columns lined up with them. */
export interface Dataset {
  /** The activity that produced it, such as "Opinion survey (mock)". */
  producedBy: string;
  ids: Array<string>;
  columns: Record<string, Column>;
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

/** A `Dataset` from outside, such as an imported file or an emcee's action: every column checked against `ids`. */
export const DatasetSchema = z
  .object({
    producedBy: z.string(),
    ids: z.array(z.string()),
    columns: z.record(z.string(), ColumnSchema),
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

/** `dataset`'s rows for `ids`, in that order. An id it has no row for gets missing values. */
export function rowsFor(dataset: Dataset, ids: ReadonlyArray<string>): Dataset {
  const rowOf = new Map(dataset.ids.map((id, row) => [id, row]));
  const rows = ids.map((id) => rowOf.get(id) ?? -1);
  return {
    producedBy: dataset.producedBy,
    ids: [...ids],
    columns: Object.fromEntries(
      Object.entries(dataset.columns).map(([name, column]) => [name, pickColumn(column, rows)]),
    ),
  };
}
