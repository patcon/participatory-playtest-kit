import { z } from "zod";
import { DatasetSchema, rowsFor } from "./dataset.ts";
import type { ColumnKind, Dataset } from "./dataset.ts";
import { SAMPLE_IDS, SAMPLES } from "./samples/index.ts";
import type { SampleId } from "./samples/index.ts";

/** Where a dataset comes from: a sample, made for whoever is asked about, or a table of rows someone brought. */
export type DatasetSource =
  | { kind: "sample"; sample: SampleId; seed: number }
  | { kind: "table"; dataset: Dataset };

export const DatasetSourceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("sample"),
    sample: z.enum(SAMPLE_IDS),
    seed: z
      .int()
      .min(0)
      .max(2 ** 32 - 1),
  }),
  z.object({ kind: z.literal("table"), dataset: DatasetSchema }),
]) satisfies z.ZodType<DatasetSource>;

/** `source`'s rows for `ids`. A sample makes them; a table looks them up, with missing values for anyone it lacks. */
export function datasetOf(source: DatasetSource, ids: ReadonlyArray<string>): Dataset {
  if (source.kind === "table") {
    return rowsFor(source.dataset, ids);
  }
  const { producedBy, make } = SAMPLES[source.sample];
  return { producedBy, ids: [...ids], columns: make(ids, source.seed) };
}

/** What a source holds, without making its rows. */
export interface SourceInfo {
  /** The sample's name, or null for a table. */
  name: string | null;
  producedBy: string;
  columns: Record<string, ColumnKind>;
}

export function aboutSource(source: DatasetSource): SourceInfo {
  if (source.kind === "sample") {
    const { name, producedBy, columns } = SAMPLES[source.sample];
    return { name, producedBy, columns };
  }
  const { producedBy, columns } = source.dataset;
  return {
    name: null,
    producedBy,
    columns: Object.fromEntries(Object.entries(columns).map(([key, c]) => [key, c.kind])),
  };
}
