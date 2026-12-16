import { z } from "zod";
import { CUE_TYPE_IDS } from "./cues/cueTypes.ts";
import type { CueTypeId } from "./cues/cueTypes.ts";
import { FITS } from "./matching/match.ts";
import type { Algorithm, Grouping } from "./matching/match.ts";

/** The most people a room expects, and so the largest group size or count worth asking for. */
export const MAX_GROUPING = 50;

const whole = (min: number) => z.int().min(min).max(MAX_GROUPING);

const ColumnRefSchema = z.object({ dataset: z.string(), column: z.string() });

export const AlgorithmSchema = z.discriminatedUnion("by", [
  z.object({ by: z.literal("random") }),
  z.object({
    by: z.literal("diversity"),
    aim: z.enum(["max", "min"]),
    fields: z.array(ColumnRefSchema),
  }),
]) satisfies z.ZodType<Algorithm>;

export const GroupingSchema = z.discriminatedUnion("by", [
  z.object({ by: z.literal("groupSize"), groupSize: whole(2), fit: z.enum(FITS) }),
  z.object({ by: z.literal("groupCount"), groupCount: whole(1) }),
]) satisfies z.ZodType<Grouping>;

/**
 * How the next round is matched and cued, and what phones show. Set from the emcee's tools; a
 * change mid-round applies to the next one, except `showFoundCount`, which phones pick up straight away.
 */
export const MatchConfigSchema = z.object({
  algorithm: AlgorithmSchema,
  grouping: GroupingSchema,
  cue: z.enum(CUE_TYPE_IDS) satisfies z.ZodType<CueTypeId>,
  showFoundCount: z.boolean(),
});
export type MatchConfig = z.infer<typeof MatchConfigSchema>;

export const DEFAULT_CONFIG: MatchConfig = {
  algorithm: { by: "random" },
  cue: "colour",
  grouping: { by: "groupSize", fit: "smart", groupSize: 3 },
  showFoundCount: false,
};
