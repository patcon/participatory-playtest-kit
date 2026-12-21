import { z } from "zod";
import { AMBIENT_PRESET_IDS, AMBIENT_PRESETS } from "./ambient/score.ts";
import type { AmbientPresetId, ArousalSource } from "./ambient/score.ts";
import { MOOD_PRESET_IDS } from "./mood/score.ts";
import type { MoodPresetId } from "./mood/score.ts";

export type { AmbientPresetId, ArousalSource, MoodPresetId };
export { CHORD_SECONDS } from "./blade-runner/score.ts";

/** What drives a sound. Only valence for now; graph properties join later as optional fields. */
export interface AudioSignal {
  /** −1 to +1, the room's mean; null when no one has one, and the sound fades out. */
  valence: number | null;
}

export interface MoodOptions {
  preset: MoodPresetId;
}

export interface AmbientOptions {
  preset: AmbientPresetId;
  /** A pitch class, 0 (C) to 11 (B). */
  tonic: number;
  /** "Also move tempo, tone and register": without, only the mode follows valence. */
  cues: boolean;
  arousal: ArousalSource;
}

/** Blade Runner has no options. */
export type BladeRunnerOptions = Record<string, never>;

/** Each kind of sound's options, by kind. A new kind goes here, then in `KINDS` and `VOICES`. */
export interface AudioOptions {
  "mood-tones": MoodOptions;
  ambient: AmbientOptions;
  "blade-runner": BladeRunnerOptions;
}

export type AudioKind = keyof AudioOptions;

/** A sound and its options: options only exist with their kind. */
export type AudioChoice = { [K in AudioKind]: { kind: K; options: AudioOptions[K] } }[AudioKind];

/** A kind's name, how to check its options, and their defaults. No Web Audio or React, for a server to load. */
export interface Kind<O> {
  label: string;
  schema: z.ZodType<O>;
  defaults: O;
}

const unit = z.number().min(0).max(1);

const MoodOptionsSchema = z.object({
  preset: z.enum(MOOD_PRESET_IDS),
}) satisfies z.ZodType<MoodOptions>;

const ArousalSourceSchema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("preset") }),
  z.object({ source: z.literal("infer"), dark: unit, bright: unit }),
  z.object({ source: z.literal("manual"), value: unit }),
]) satisfies z.ZodType<ArousalSource>;

const AmbientOptionsSchema = z.object({
  preset: z.enum(AMBIENT_PRESET_IDS),
  tonic: z.number().int().min(0).max(11),
  cues: z.boolean(),
  arousal: ArousalSourceSchema,
}) satisfies z.ZodType<AmbientOptions>;

const BladeRunnerOptionsSchema = z.object({}) satisfies z.ZodType<BladeRunnerOptions>;

/** Every kind, by kind: a mapped type, so a kind in `AudioOptions` must be here. */
export type Kinds = { [K in AudioKind]: Kind<AudioOptions[K]> };

export const KINDS: Kinds = {
  "mood-tones": {
    label: "Mood tones",
    schema: MoodOptionsSchema,
    defaults: { preset: "sad-happy" },
  },
  ambient: {
    label: "Ambient",
    schema: AmbientOptionsSchema,
    defaults: {
      preset: "melancholic",
      tonic: AMBIENT_PRESETS.melancholic.defaultTonic,
      cues: true,
      arousal: { source: "preset" },
    },
  },
  "blade-runner": {
    label: "Blade Runner",
    schema: BladeRunnerOptionsSchema,
    defaults: {},
  },
};

export const AudioChoiceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mood-tones"), options: KINDS["mood-tones"].schema }),
  z.object({ kind: z.literal("ambient"), options: KINDS.ambient.schema }),
  z.object({ kind: z.literal("blade-runner"), options: KINDS["blade-runner"].schema }),
]) satisfies z.ZodType<AudioChoice>;

type DefaultChoices = { [K in AudioKind]: { kind: K; options: AudioOptions[K] } };

const DEFAULT_CHOICES: DefaultChoices = {
  "mood-tones": { kind: "mood-tones", options: KINDS["mood-tones"].defaults },
  ambient: { kind: "ambient", options: KINDS.ambient.defaults },
  "blade-runner": { kind: "blade-runner", options: KINDS["blade-runner"].defaults },
};

/** `kind` with its default options. */
export function defaultChoice(kind: AudioKind): AudioChoice {
  return DEFAULT_CHOICES[kind];
}
