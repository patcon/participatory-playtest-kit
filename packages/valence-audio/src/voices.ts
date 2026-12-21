import { AmbientOptions } from "./ambient/Options.tsx";
import { startAmbient } from "./ambient/sound.ts";
import { BladeRunnerOptions } from "./blade-runner/Options.tsx";
import { startBladeRunner } from "./blade-runner/sound.ts";
import { MoodTonesOptions } from "./mood/Options.tsx";
import { startMoodTones } from "./mood/sound.ts";
import { KINDS } from "./settings.ts";
import type { AudioChoice, AudioKind, AudioOptions, AudioSignal } from "./settings.ts";
import type { Sound, Voice } from "./voice.ts";

/** Every voice, by kind: a mapped type, so each kind in `AudioOptions` must have one. */
export type Voices = { [K in AudioKind]: Voice<AudioOptions[K]> };

export const VOICES: Voices = {
  "mood-tones": { ...KINDS["mood-tones"], start: startMoodTones, Options: MoodTonesOptions },
  ambient: { ...KINDS.ambient, start: startAmbient, Options: AmbientOptions },
  "blade-runner": {
    ...KINDS["blade-runner"],
    start: startBladeRunner,
    Options: BladeRunnerOptions,
  },
};

/** A running sound, its kind erased: it takes any choice and configures itself only from its own kind's. */
export interface Playing {
  kind: AudioKind;
  update: (signal: AudioSignal) => void;
  configure: (choice: AudioChoice) => void;
  stop: () => void;
}

/** A sound of `choice`'s kind, started into `out` with its options. */
export function play<K extends AudioKind>(
  ctx: AudioContext,
  out: AudioNode,
  choice: { kind: K; options: AudioOptions[K] },
): Playing {
  const sound: Sound<AudioOptions[K]> = VOICES[choice.kind].start(ctx, out, choice.options);
  const ours = (next: AudioChoice): next is AudioChoice & { options: AudioOptions[K] } =>
    next.kind === choice.kind;
  return {
    kind: choice.kind,
    update: (signal) => sound.update(signal),
    configure: (next) => {
      if (ours(next)) {
        sound.configure(next.options);
      }
    },
    stop: () => sound.stop(),
  };
}
