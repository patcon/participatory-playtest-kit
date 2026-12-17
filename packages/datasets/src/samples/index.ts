import type { Column, ColumnKind } from "../dataset.ts";
import { neighbourhoods } from "./neighbourhoods.ts";
import { opinions } from "./opinions.ts";
import { upbringing } from "./upbringing.ts";

/** A made-up dataset that stands in for an activity's output. */
export interface Sample {
  name: string;
  producedBy: string;
  /** The columns `make` gives, by kind. */
  columns: Record<string, ColumnKind>;
  /** Each id's row, the same for that id and `seed` whatever the other ids. */
  make: (ids: ReadonlyArray<string>, seed: number) => Record<string, Column>;
}

export const SAMPLE_IDS = ["neighbourhoods", "upbringing", "opinions"] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

/** Every sample. Adding one is a file that exports a `Sample`, plus a line here and in `SAMPLE_IDS`. */
export const SAMPLES: Record<SampleId, Sample> = { neighbourhoods, opinions, upbringing };
