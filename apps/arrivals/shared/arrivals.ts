import { z } from "zod";

export const LIMITS = {
  durationS: { max: 600, min: 1 },
  people: { max: 1000, min: 1 },
  threshold: { max: 1000, min: 1 },
} as const;

/**
 * The emcee's steps, in order: people arriving, then the activity. Moving between them is the
 * phones' to play (the finale; see `src/participant/finale.ts`), so the room has no step for it.
 */
export const PhaseSchema = z.enum(["arriving", "activity"]);
export type Phase = z.infer<typeof PhaseSchema>;

/** Which phones the count includes: every one with the page open, or only those that tapped Ready. */
export const DataSourceSchema = z.enum(["connected", "ready"]);
export type DataSource = z.infer<typeof DataSourceSchema>;

/** What phones play as the room fills: the THX-style deep note, or the jungle building to a thunderclap. */
export const SoundSchema = z.enum(["deepNote", "jungle"]);
export type Sound = z.infer<typeof SoundSchema>;

/**
 * What phones' screens do as the room fills: black to white, or (to go with the jungle) a sky going
 * down through sunset into night, lit by a flash of lightning just before the thunderclap.
 */
export const VisualSchema = z.enum(["darkToLight", "sundownLightning"]);
export type Visual = z.infer<typeof VisualSchema>;

/** A participant: past the start screen, so count me in. */
export const ParticipantActionSchema = z.object({ type: z.literal("ready") });

/** The emcee's steps and settings, and resetting the room. */
export const EmceeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("phase"), phase: PhaseSchema }),
  z.object({
    type: z.literal("threshold"),
    threshold: z.int().min(LIMITS.threshold.min).max(LIMITS.threshold.max),
  }),
  z.object({ type: z.literal("source"), source: DataSourceSchema }),
  z.object({ type: z.literal("sound"), sound: SoundSchema }),
  z.object({ type: z.literal("soundBeforeJoin"), soundBeforeJoin: z.boolean() }),
  z.object({ type: z.literal("visual"), visual: VisualSchema }),
  z.object({ type: z.literal("showNumbers"), showNumbers: z.boolean() }),
  z.object({ type: z.literal("reset") }),
]);
