import type { AudioSignal, MoodOptions } from "../settings.ts";
import type { Sound } from "../voice.ts";
import { moodScore } from "./score.ts";

/** Each wave's level, so a note sounds about as loud whichever wave plays it. */
const WAVE_GAIN: Partial<Record<OscillatorType, number>> = {
  sawtooth: 0.1,
  square: 0.15,
  triangle: 0.32,
  sine: 0.55,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const hz = (note: number, bend: number) => 440 * 2 ** ((note - 69 + bend) / 12);

/** One oscillator on `bus`: struck and decaying, or (a sawtooth, filtered) plucked and held a little. */
function playWave(
  ctx: AudioContext,
  bus: AudioNode,
  type: OscillatorType,
  freq: number,
  vel: number,
  durSec: number,
) {
  const now = ctx.currentTime;
  const amp = Math.max((WAVE_GAIN[type] ?? 0.1) * (vel / 127), 0.0001);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (type === "sine" || type === "triangle") {
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.92);
  } else {
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(amp, now + 0.008);
    gain.gain.setValueAtTime(amp, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.45);
  }
  if (type === "sawtooth") {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = clamp(freq * (1.2 + (vel / 127) * 2.5), 200, 3200);
    filter.Q.value = 0.8;
    osc.connect(filter).connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(bus);
  osc.start(now);
  osc.stop(now + durSec);
}

/** A note in wave `a` blended `blend` of the way to wave `b`. */
function playTone(
  ctx: AudioContext,
  bus: AudioNode,
  freq: number,
  vel: number,
  durSec: number,
  [a, b, blend]: [OscillatorType, OscillatorType, number],
) {
  if (vel < 0.5) {
    return;
  }
  if (1 - blend >= 0.005) {
    playWave(ctx, bus, a, freq, vel * (1 - blend), durSec);
  }
  if (b !== a && blend > 0.01) {
    playWave(ctx, bus, b, freq, vel * blend, durSec);
  }
}

/** Starts `oscs` now and stops them at `end`. */
function run(ctx: AudioContext, oscs: ReadonlyArray<OscillatorNode>, end: number) {
  for (const osc of oscs) {
    osc.start(ctx.currentTime);
    osc.stop(end);
  }
}

/**
 * The angry layer, `evil` (0 to 1) loud: two saws detuned apart, a wobbling triangle, and an
 * inharmonic FM pair. Evil by instability, not volume.
 */
function playAngry(
  ctx: AudioContext,
  bus: AudioNode,
  freq: number,
  vel: number,
  durSec: number,
  evil: number,
) {
  if (evil < 0.001) {
    return;
  }
  const now = ctx.currentTime;
  const end = now + durSec;
  const amp = Math.max(0.07 * clamp(vel / 127, 0, 1) * evil, 0.0001);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(amp, now + 0.01);
  master.gain.setValueAtTime(amp, now + 0.01);
  master.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.72);
  master.connect(bus);
  const level = (value: number) => {
    const gain = ctx.createGain();
    gain.gain.value = value;
    return gain;
  };
  const saws = [-evil * 18, evil * 18].map((cents) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq * 2 ** (cents / 1200);
    osc.connect(level(0.45)).connect(master);
    return osc;
  });
  run(ctx, saws, end);
  if (evil > 0.05) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 1.8 + Math.random() * 1.2;
    const wobble = ctx.createOscillator();
    wobble.type = "triangle";
    wobble.frequency.value = freq * 1.003;
    lfo.connect(level(evil * freq * 0.008)).connect(wobble.frequency);
    wobble.connect(level(0.18 * evil)).connect(master);
    run(ctx, [lfo, wobble], end);
  }
  if (evil > 0.1) {
    const mod = ctx.createOscillator();
    mod.frequency.value = freq * (2.13 + evil * 0.4);
    const carrier = ctx.createOscillator();
    carrier.frequency.value = freq;
    mod.connect(level(evil * freq * 0.06)).connect(carrier.frequency);
    carrier.connect(level(0.22 * evil)).connect(master);
    run(ctx, [mod, carrier], end);
  }
}

/**
 * Mood Tones: the chord's notes one at a time, round and round, at the score's tempo, through a
 * compressor and makeup gain to `out`. A null valence holds the last one.
 */
export function startMoodTones(
  ctx: AudioContext,
  out: AudioNode,
  options: MoodOptions,
): Sound<MoodOptions> {
  const bus = ctx.createDynamicsCompressor();
  bus.threshold.value = -24;
  bus.knee.value = 10;
  bus.ratio.value = 8;
  bus.attack.value = 0.003;
  bus.release.value = 0.15;
  const makeup = ctx.createGain();
  makeup.gain.value = 2.5;
  bus.connect(makeup).connect(out);

  let preset = options.preset;
  let valence = 0;
  let index = 0;
  let shown = "";
  let timer: ReturnType<typeof setTimeout>;

  const tick = () => {
    const step = moodScore(preset, valence);
    const nearest = step.chordBlend > 0.5 ? step.chordHi : step.chordLo;
    if (nearest.join() !== shown) {
      shown = nearest.join();
      index = 0;
    }
    const chord = Math.random() < step.chordBlend ? step.chordHi : step.chordLo;
    const note = chord[index % chord.length];
    index++;
    const freq = hz(note, step.pitchBend * 2);
    const durSec = (step.tempo * 0.8) / 1000;
    playAngry(ctx, bus, freq, step.velocity, durSec, step.evil);
    playTone(ctx, bus, freq, step.velocity * (1 - step.evil), durSec, [
      step.waveA,
      step.waveB,
      step.waveBlend,
    ]);
    timer = setTimeout(tick, step.tempo);
  };
  // After the caller's first `update`, so the first note is at the room's valence.
  timer = setTimeout(tick);

  return {
    update(signal: AudioSignal) {
      if (signal.valence !== null) {
        valence = signal.valence;
      }
    },
    configure(next) {
      if (next.preset !== preset) {
        preset = next.preset;
        index = 0;
      }
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
