/** D major pentatonic, so any sounds that overlap are in tune. */
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93];

/** How many of the scale's notes, from its lowest, a sound can start on. */
export const STEPS = 6;

/** The frequency of a step up the scale. */
export const hz = (step: number) =>
  440 * 2 ** ((SCALE[Math.min(step, SCALE.length - 1)] - 69) / 12);

/** Plays into `out` from `at`, in the context's time, starting on `step` of the scale. */
export type Play = (context: BaseAudioContext, out: AudioNode, at: number, step: number) => void;

/** A sound, and the gain that makes it about as loud as the others for the same occasion. */
export interface Sound {
  gain: number;
  play: Play;
}

interface Envelope {
  gain: number;
  attackS?: number;
  /** Seconds until it can't be heard. */
  decayS: number;
}

interface Tone extends Envelope {
  from: number;
  /** The pitch it bends to, over `bendS`; its own by default. */
  to?: number;
  bendS?: number;
  type?: OscillatorType;
}

interface Noise extends Envelope {
  filter: BiquadFilterType;
  from: number;
  /** Where its filter moves to as it lasts; stays where it is by default. */
  to?: number;
  q?: number;
}

const ATTACK_S = 0.004;
const BEND_S = 0.06;
const lastsS = ({ attackS = ATTACK_S, decayS }: Envelope) => attackS + decayS * 1.3;

function envelope(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  { gain, attackS = ATTACK_S, decayS }: Envelope,
): GainNode {
  const node = new GainNode(context, { gain: 0 });
  node.gain.setValueAtTime(0, at);
  node.gain.linearRampToValueAtTime(gain, at + attackS);
  node.gain.setTargetAtTime(0, at + attackS, decayS / 6);
  node.connect(out);
  return node;
}

/** Plays `source` through `last`, from `at` until `until`, then lets both go. */
function run(source: AudioScheduledSourceNode, last: AudioNode, at: number, until: number): void {
  source.addEventListener("ended", () => last.disconnect());
  source.start(at);
  source.stop(until);
}

export function tone(context: BaseAudioContext, out: AudioNode, at: number, options: Tone): void {
  const { from, to = from, bendS = BEND_S, type = "sine" } = options;
  const oscillator = new OscillatorNode(context, { frequency: from, type });
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + bendS);
  const shape = envelope(context, out, at, options);
  oscillator.connect(shape);
  run(oscillator, shape, at, at + lastsS(options));
}

export function noise(context: BaseAudioContext, out: AudioNode, at: number, options: Noise): void {
  const { filter: type, from, to = from, q = 1, attackS = ATTACK_S, decayS } = options;
  const { sampleRate } = context;
  const buffer = new AudioBuffer({ length: Math.ceil(sampleRate * lastsS(options)), sampleRate });
  buffer.getChannelData(0).forEach((_, i, samples) => {
    samples[i] = Math.random() * 2 - 1;
  });
  const source = new AudioBufferSourceNode(context, { buffer });
  const filter = new BiquadFilterNode(context, { type, frequency: from, Q: q });
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + attackS + decayS);
  const shape = envelope(context, out, at, options);
  source.connect(filter).connect(shape);
  run(source, shape, at, at + lastsS(options));
}

const STRING_S = 1.6;
/** Just under half, so the string dies away. */
const STRING_KEEPS = 0.4985;

/** A plucked string (Karplus-Strong), put in tune by its playback rate as its period is a whole number of samples. */
export function string(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  { from, gain }: { from: number; gain: number },
): void {
  const { sampleRate } = context;
  const period = Math.round(sampleRate / from);
  const buffer = new AudioBuffer({ length: Math.ceil(sampleRate * STRING_S), sampleRate });
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] =
      i <= period
        ? 0.5 * (samples[i - 1] ?? 0) + 0.5 * (Math.random() * 2 - 1)
        : STRING_KEEPS * (samples[i - period] + samples[i - period - 1]);
  }
  const playbackRate = (from * (period + 0.5)) / sampleRate;
  const source = new AudioBufferSourceNode(context, { buffer, playbackRate });
  const shape = envelope(context, out, at, { gain, attackS: 0.002, decayS: 1.3 });
  source.connect(shape);
  run(source, shape, at, at + STRING_S / playbackRate);
}
