import { AudioChoiceSchema, defaultChoice } from "@workspace/valence-audio/settings";
import type { AudioChoice } from "@workspace/valence-audio/settings";
import { z } from "zod";

/** The screens that can play: the front, or the emcee's own phone. */
export const AUDIO_SCREENS = ["front", "emcee"] as const;
export type AudioScreen = (typeof AUDIO_SCREENS)[number];

/** The emcee's audio: whether it plays, on which screen, how loud, and which sound with what options. */
export interface AudioSettings {
  playing: boolean;
  on: AudioScreen;
  /** 0 to 1. */
  volume: number;
  choice: AudioChoice;
}

export const AudioSettingsSchema = z.object({
  playing: z.boolean(),
  on: z.enum(AUDIO_SCREENS),
  volume: z.number().min(0).max(1),
  choice: AudioChoiceSchema,
}) satisfies z.ZodType<AudioSettings>;

/** Off, on the front, at 0.7 (Ambient's volume to start), with Mood Tones as designed. */
export const DEFAULT_AUDIO: AudioSettings = {
  playing: false,
  on: "front",
  volume: 0.7,
  choice: defaultChoice("mood-tones"),
};
