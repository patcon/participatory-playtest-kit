import type { Occasion, SoundChoices, SoundNames } from "./settings.ts";
import { ARRIVING } from "./sounds/arriving.ts";
import { LEAVING } from "./sounds/leaving.ts";
import { LINKS } from "./sounds/linking.ts";
import { STEPS } from "./sounds/synth.ts";
import type { Sound } from "./sounds/synth.ts";

const SOUNDS = {
  arriving: ARRIVING,
  leaving: LEAVING,
  linking: LINKS,
} satisfies { [O in Occasion]: Record<SoundNames[O], Sound> };

/** The chosen sound for an occasion, or none. */
function chosen(occasion: Occasion, choices: SoundChoices): Sound | undefined {
  const sounds: Partial<Record<string, Sound>> = SOUNDS[occasion];
  return sounds[choices[occasion]];
}

let last = -1;

/** Any of the steps but the last one, so no two in a row are the same. */
function anyStep(): number {
  const others = Array.from({ length: STEPS }, (_, i) => i).filter((step) => step !== last);
  last = others[Math.floor(Math.random() * others.length)];
  return last;
}

/** Plays an occasion's chosen sound once, on a note of its own, into `out` from `at` in the context's time. */
export function playSound(
  occasion: Occasion,
  choices: SoundChoices,
  {
    context,
    out,
    at,
    times = 1,
  }: { context: BaseAudioContext; out: AudioNode; at: number; times?: number },
): void {
  const sound = chosen(occasion, choices);
  if (!sound) {
    return;
  }
  const volume = new GainNode(context, { gain: sound.gain * times });
  volume.connect(out);
  sound.play(context, volume, at, anyStep());
}
