import { GLASS_NOTES, between, pick } from "./score.ts";
import type { MakeVoice } from "./voice.ts";

/** Fades `out` with the level, which is squared, as ears hear loudness, so it falls away evenly. */
function fader(context: AudioContext, out: AudioNode) {
  const node = new GainNode(context, { gain: 0 });
  node.connect(out);
  return {
    node,
    follow: (level: number, constantS: number) => {
      node.gain.setTargetAtTime(level ** 2, context.currentTime, constantS);
    },
  };
}

function startAll(sources: ReadonlyArray<AudioScheduledSourceNode>): () => void {
  sources.forEach((source) => source.start());
  return () => sources.forEach((source) => source.stop());
}

/** Sways `param` by up to `depth` either side of its value, `hz` times a second. */
function sway(context: AudioContext, param: AudioParam, depth: number, hz: number): OscillatorNode {
  const oscillator = new OscillatorNode(context, { frequency: hz });
  oscillator.connect(new GainNode(context, { gain: depth })).connect(param);
  return oscillator;
}

const TUNE_S = 0.02;
/** Brings a steady note down to about the loudness of the sounds that come and go. */
const TONE_GAIN = 0.4;

/** One steady note, a triangle, whose overtones carry on a phone's small speaker. The same on every phone. */
export const tone: MakeVoice = (context, out) => {
  const { node, follow } = fader(context, out);
  const oscillator = new OscillatorNode(context, { type: "triangle" });
  oscillator.connect(new GainNode(context, { gain: TONE_GAIN })).connect(node);
  return {
    follow,
    tune: (hz) => oscillator.frequency.setTargetAtTime(hz, context.currentTime, TUNE_S),
    stop: startAll([oscillator]),
  };
};

/** That note, swelling and fading about twice a second, each phone at its own speed. */
export const pulse: MakeVoice = (context, out) => {
  const swell = new GainNode(context, { gain: 0.8 });
  swell.connect(out);
  const swaying = sway(context, swell.gain, 0.7, between(1.6, 2.6));
  const note = tone(context, swell);
  const stopSwaying = startAll([swaying]);
  return {
    ...note,
    stop: () => {
      note.stop();
      stopSwaying();
    },
  };
};

const NOISE_S = 4;

function noise(context: AudioContext): AudioBufferSourceNode {
  const buffer = context.createBuffer(1, NOISE_S * context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  return new AudioBufferSourceNode(context, { buffer, loop: true });
}

const SLOWEST_GLASS_S = 0.1;

/**
 * A wet finger round a glass's rim: each phone its own note, two sines a hair apart that shimmer, and some
 * of the finger's breath, as ears can't place a pure note.
 */
export const glass: MakeVoice = (context, out) => {
  const { node, follow } = fader(context, out);
  const hz = pick(GLASS_NOTES);
  const swell = new GainNode(context, { gain: 0.7 });
  swell.connect(node);
  const [low, high, over] = [
    { frequency: hz, gain: 0.32 },
    { frequency: hz * between(1.002, 1.004), gain: 0.25 },
    { frequency: hz * 2, gain: 0.12 },
  ].map(({ frequency, gain }) => {
    const oscillator = new OscillatorNode(context, { frequency });
    oscillator.connect(new GainNode(context, { gain })).connect(swell);
    return oscillator;
  });
  const finger = noise(context);
  finger
    .connect(new BiquadFilterNode(context, { type: "bandpass", frequency: hz * 2, Q: 12 }))
    .connect(new GainNode(context, { gain: 0.5 }))
    .connect(swell);
  const swaying = sway(context, swell.gain, 0.3, between(0.2, 0.5));
  return {
    // It takes a moment to start singing.
    follow: (level, constantS) => follow(level, Math.max(SLOWEST_GLASS_S, constantS)),
    stop: startAll([low, high, over, finger, swaying]),
  };
};

/** Wind through leaves: noise whose pitch wanders, and opens up the nearer the circle. */
export const wind: MakeVoice = (context, out) => {
  const { node, follow } = fader(context, out);
  const band = new BiquadFilterNode(context, { type: "bandpass", frequency: 600, Q: 1.4 });
  const source = noise(context);
  source
    .connect(band)
    .connect(new GainNode(context, { gain: 1.1 }))
    .connect(node);
  const slow = sway(context, band.detune, 500, between(0.1, 0.25));
  const quick = sway(context, band.detune, 250, between(0.4, 0.9));
  return {
    follow: (level, constantS) => {
      follow(level, constantS);
      band.frequency.setTargetAtTime(600 + 1200 * level, context.currentTime, constantS);
    },
    stop: startAll([source, slow, quick]),
  };
};
