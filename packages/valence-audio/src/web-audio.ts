/** Helpers the sounds' Web Audio shells share. */

/** A MIDI note's frequency. */
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** A reverb's impulse: `seconds` of stereo noise, decaying as `(1 − x) ** power`. */
export function impulse(ctx: BaseAudioContext, seconds: number, power: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** power;
    }
  }
  return buffer;
}

/**
 * Holds `param` at its value at `t`, dropping what's scheduled after. Firefox has no
 * cancelAndHoldAtTime, so there it holds the value it has now.
 */
export function holdAt(param: AudioParam, t: number) {
  const maybe: Partial<AudioParam> = param;
  if (maybe.cancelAndHoldAtTime) {
    param.cancelAndHoldAtTime(t);
  } else {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
  }
}

export function gainNode(ctx: BaseAudioContext, value = 1): GainNode {
  const gain = ctx.createGain();
  gain.gain.value = value;
  return gain;
}
