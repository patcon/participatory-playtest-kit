// Adapted from polislike-partykit-reaction-canvas's arrival canvas, itself after
// https://patcon.github.io/thx-deep-note/thx-2021-js1024.html (Joe Maffei, JS1024 2021).

import { FADE_OUT_S, SUSTAIN_MS } from "./finale.ts";
import type { ArrivalSound } from "./arrivalSound.ts";
import { AFTER_RESTART_S, RESTART_FADE_S } from "./soundscape/automation.ts";

const PARTIAL_LEVELS = Float32Array.of(
  0,
  0.5,
  0.331,
  0.052,
  0.083,
  0.008,
  0.004,
  0.03,
  0.028,
  0.023,
  0.009,
  0.004,
  0.003,
  0.008,
  0.005,
  0.006,
);
const VOICE_HARMONICS = Float32Array.of(
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  4,
  4,
  4,
  4,
  6,
  6,
  8,
  8,
  8,
  12,
  12,
  12,
  16,
  16,
  16,
  24,
  24,
  24,
  32,
  32,
  40,
);
const BASE_FREQ = 37.5;
const MAX_GAIN = 0.75;
const OPENING_GAIN = 0.15;
/** Where the fade ends before cutting to silence: about 60 dB down, and an exponential ramp can't reach 0. */
const FADE_FLOOR = 0.001;

interface Voice {
  osc: OscillatorNode;
  initFreq: number;
  finalFreq: number;
}

export function voiceFrequency(initFreq: number, finalFreq: number, fill: number): number {
  return initFreq + (finalFreq - initFreq) * fill;
}

export function followGain(fill: number, soundBeforeJoin: boolean): number {
  const floor = soundBeforeJoin ? OPENING_GAIN : 0;
  return floor + fill * (MAX_GAIN - floor);
}

export class DeepNote implements ArrivalSound {
  #ctx: AudioContext;
  #master: GainNode;
  #voices: Array<Voice>;
  #fade: ReturnType<typeof setTimeout> | null = null;
  #quietUntil = 0;

  constructor(ctx: AudioContext) {
    this.#ctx = ctx;
    this.#master = ctx.createGain();
    this.#master.gain.value = 0;
    this.#master.connect(ctx.destination);
    this.#voices = Array.from(VOICE_HARMONICS, (harmonic) => this.#voice(harmonic));
  }

  follow(fill: number, soundBeforeJoin: boolean): void {
    this.#cancelFade();
    this.#glide(fill, followGain(fill, soundBeforeJoin));
  }

  finale(): void {
    this.#cancelFade();
    this.#glide(1, MAX_GAIN);
    this.#fade = setTimeout(() => {
      const gain = this.#master.gain;
      const now = this.#ctx.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(Math.max(gain.value, FADE_FLOOR), now);
      gain.exponentialRampToValueAtTime(FADE_FLOOR, now + FADE_OUT_S);
      gain.setValueAtTime(0, now + FADE_OUT_S);
    }, SUSTAIN_MS);
  }

  restart(fill: number, soundBeforeJoin: boolean): void {
    this.#cancelFade();
    const now = this.#ctx.currentTime;
    const quiet = now + RESTART_FADE_S;
    const gain = this.#master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, quiet);
    for (const { osc, initFreq } of this.#voices) {
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setValueAtTime(osc.frequency.value, now);
      osc.frequency.setValueAtTime(initFreq, quiet);
    }
    this.#quietUntil = quiet;
    this.follow(fill, soundBeforeJoin);
  }

  silence(): void {
    this.#cancelFade();
    this.#master.gain.setTargetAtTime(0, this.#ctx.currentTime, 0.2);
  }

  dispose(): void {
    this.#cancelFade();
    for (const { osc } of this.#voices) {
      osc.stop();
      osc.disconnect();
    }
    this.#master.disconnect();
  }

  #glide(fill: number, gain: number): void {
    const start = Math.max(this.#ctx.currentTime, this.#quietUntil + AFTER_RESTART_S);
    for (const { osc, initFreq, finalFreq } of this.#voices) {
      osc.frequency.setTargetAtTime(voiceFrequency(initFreq, finalFreq, fill), start, 1);
    }
    this.#master.gain.cancelScheduledValues(start);
    this.#master.gain.setTargetAtTime(gain, start, 0.5);
  }

  #cancelFade(): void {
    if (this.#fade !== null) {
      clearTimeout(this.#fade);
      this.#fade = null;
    }
  }

  #voice(harmonic: number): Voice {
    const ctx = this.#ctx;
    const phase = Math.random() * 45;
    const real = PARTIAL_LEVELS.map((v, i) => -v * Math.sin(phase * i));
    const imag = PARTIAL_LEVELS.map((v, i) => v * Math.cos(phase * i));
    const initFreq = 200 + Math.random() * 100;
    const finalFreq = BASE_FREQ * harmonic * (1 + Math.random() * 0.02);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
    osc.frequency.value = initFreq;
    const gain = ctx.createGain();
    gain.gain.value = 1 / VOICE_HARMONICS.length;
    const panner = ctx.createStereoPanner();
    panner.pan.value = 1 - Math.random() * 2;
    osc.connect(gain).connect(panner).connect(this.#master);
    osc.start();
    return { finalFreq, initFreq, osc };
  }
}
