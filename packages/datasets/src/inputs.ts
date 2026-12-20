import { z } from "zod";
import { DatasetSourceSchema } from "./source.ts";
import type { DatasetSource } from "./source.ts";

/** Data from another activity, loaded for a feature to read, by an id unique among the room's inputs. */
export interface DataInput {
  id: string;
  source: DatasetSource;
}

/** A room's inputs from outside, such as an emcee's action: each source checked, and no id used twice. */
export const DataInputsSchema = z
  .array(z.object({ id: z.string().min(1), source: DatasetSourceSchema }))
  .refine((inputs) => new Set(inputs.map((input) => input.id)).size === inputs.length, {
    message: "Each input needs its own id.",
  }) satisfies z.ZodType<Array<DataInput>>;
