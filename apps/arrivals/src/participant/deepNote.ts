// Adapted from polislike-partykit-reaction-canvas's arrival canvas, itself after
// https://patcon.github.io/thx-deep-note/thx-2021-js1024.html (Joe Maffei, JS1024 2021).

import { FADE_OUT_S, SUSTAIN_MS } from "./finale.ts";
import type { ArrivalSound } from "./arrivalSound.ts";

/** Partial levels from a cello sample (divided by 1000 when used). */
const PARTIAL_LEVELS = Float32Array.of(0, 500, 331, 52, 83, 8, 4, 30, 28, 23, 9, 4, 3, 8, 5, 6);
/** Harmonic multipliers of the base: a D-major chord across four octaves. */
const MULTIPLIERS = Float32Array.of(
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
/** How loud the opening cluster plays before anyone has arrived, when sound before the first join is on. */
const OPENING_GAIN = 0.15;
/** Where the fade ends before cutting to silence: about 60 dB down, and an exponential ramp can't reach 0. */
const FADE_FLOOR = 0.001;
/** How long `restart` takes to fade out before the voices jump back: short, but long enough not to click. */
const RESTART_S = 0.05;

interface Voice {
  osc: OscillatorNode;
  initFreq: number;
  finalFreq: number;
}

/** A voice's pitch at `fill` (0 to 1): from its random start to its note in the chord. */
export function voiceFrequency(initFreq: number, finalFreq: number, fill: number): number {
  return initFreq + (finalFreq - initFreq) * fill;
}

/**
 * How loud the note is at `fill`. With sound before the first join, it swells from a quiet opening
 * rather than from silence, so the first arrival doesn't dip below it.
 */
export function followGain(fill: number, soundBeforeJoin: boolean): number {
  const floor = soundBeforeJoin ? OPENING_GAIN : 0;
  return floor + fill * (MAX_GAIN - floor);
}

/**
 * The deep note: thirty voices that start as a random cluster around 200–300 Hz and glide into one
 * chord as the room fills. `follow` tracks the fill; `finale` lands the chord, holds it, then fades;
 * `restart` puts it back to the start, for an arrival played again.
 */
export class DeepNote implements ArrivalSound {
  #ctx: AudioContext;
  #master: GainNode;
  #voices: Array<Voice>;
  #fade: ReturnType<typeof setTimeout> | null = null;
  /** Until when (`ctx.currentTime`) a restart is fading out; glides start after it. */
  #quietUntil = 0;

  constructor(ctx: AudioContext) {
    this.#ctx = ctx;
    this.#master = ctx.createGain();
    this.#master.gain.value = 0;
    this.#master.connect(ctx.destination);
    this.#voices = Array.from(MULTIPLIERS, (multiplier) => this.#voice(multiplier));
  }

  /** Pitches and volume follow how full the room is; the volume from a quiet opening, with `soundBeforeJoin`. */
  follow(fill: number, soundBeforeJoin: boolean): void {
    this.#cancelFade();
    this.#glide(fill, followGain(fill, soundBeforeJoin));
  }

  /**
   * The full chord, held for `SUSTAIN_MS`, then faded out over `FADE_OUT_S`. The fade is exponential, losing
   * the same decibels each second as a chord ringing out does; a linear one sounds like it drops away at the end.
   */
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

  /**
   * Back to the start, as if the room were empty: a quick fade to silence, then every voice back on
   * its starting pitch while it can't be heard. Gliding them back instead bends the whole chord down.
   */
  restart(): void {
    this.#cancelFade();
    const now = this.#ctx.currentTime;
    const quiet = now + RESTART_S;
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

  /** Starts just after any restart's fade, so it isn't cut short and the voices' jump back stays silent. */
  #glide(fill: number, gain: number): void {
    const start = Math.max(this.#ctx.currentTime, this.#quietUntil + 0.001);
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

  #voice(multiplier: number): Voice {
    const ctx = this.#ctx;
    const phase = Math.random() * 45;
    const real = PARTIAL_LEVELS.map((v, i) => (-v / 1e3) * Math.sin(phase * i));
    const imag = PARTIAL_LEVELS.map((v, i) => (v / 1e3) * Math.cos(phase * i));
    const initFreq = 200 + Math.random() * 100;
    const finalFreq = BASE_FREQ * multiplier * (1 + Math.random() * 0.02);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
    osc.frequency.value = initFreq;
    const gain = ctx.createGain();
    gain.gain.value = 1 / MULTIPLIERS.length;
    const panner = ctx.createStereoPanner();
    panner.pan.value = 1 - Math.random() * 2;
    osc.connect(gain).connect(panner).connect(this.#master);
    osc.start();
    return { finalFreq, initFreq, osc };
  }
}
