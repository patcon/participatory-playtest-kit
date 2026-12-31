import { z } from "zod";

/** Someone arriving and leaving have a sound of the same name, made to answer each other. */
export const COMING_OR_GOING = ["wood", "hello", "droplet", "glass", "bloom", "landing"] as const;
export const LINKING = ["meet", "two-notes", "snap", "strings", "spark", "together"] as const;

export type ComingOrGoing = (typeof COMING_OR_GOING)[number];
export type Linking = (typeof LINKING)[number];

/** Every sound there is, by what it's for. */
export interface SoundNames {
  arriving: ComingOrGoing;
  leaving: ComingOrGoing;
  linking: Linking;
}

/** What a room can have a sound for. */
export type Occasion = keyof SoundNames;

/** The emcee's choice for each, in a feature's state. It says nothing of which screen plays them. */
export type SoundChoices = { [O in Occasion]: SoundNames[O] | "none" };

export const SoundChoicesSchema = z.object({
  arriving: z.enum(["none", ...COMING_OR_GOING]),
  leaving: z.enum(["none", ...COMING_OR_GOING]),
  linking: z.enum(["none", ...LINKING]),
}) satisfies z.ZodType<SoundChoices>;

export const DEFAULT_SOUNDS: SoundChoices = { arriving: "wood", leaving: "wood", linking: "meet" };
