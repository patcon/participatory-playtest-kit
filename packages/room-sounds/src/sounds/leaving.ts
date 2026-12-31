import type { ComingOrGoing } from "../settings.ts";
import { wood } from "./arriving.ts";
import { hz, noise, tone } from "./synth.ts";
import type { Sound } from "./synth.ts";

/**
 * Each arrival's opposite: it falls, sinks or is cut short where the arrival rises or rings. They're
 * about 3 dB quieter than arrivals, as they matter less.
 */
export const LEAVING: Record<ComingOrGoing, Sound> = {
  /** A lower, muffled tap. */
  wood: {
    gain: 0.3,
    play: (context, out, at, step) => {
      const from = hz(step);
      tone(context, out, at, { from: from / 2, gain: 0.5, attackS: 0.008, decayS: 0.45 });
      tone(context, out, at, { from, gain: 0.15, attackS: 0.008, decayS: 0.2 });
    },
  },
  /** The same two notes, falling. */
  hello: {
    gain: 0.45,
    play: (context, out, at, step) => {
      for (const [i, from] of [hz(step + 2), hz(step)].entries()) {
        const when = at + i * 0.12;
        const gain = 0.4 - i * 0.12;
        tone(context, out, when, { from, gain, attackS: 0.012, decayS: 0.7, type: "triangle" });
        tone(context, out, when, { from: from * 2, gain: 0.05, attackS: 0.012, decayS: 0.3 });
      }
    },
  },
  /** A drop that sinks. */
  droplet: {
    gain: 0.41,
    play: (context, out, at, step) => {
      const [splash, drop] = [hz(step + 5), hz(step + 3)];
      tone(context, out, at, { from: splash * 1.3, to: splash, gain: 0.14, decayS: 0.16 });
      tone(context, out, at + 0.09, {
        from: drop * 1.5,
        to: drop * 0.75,
        bendS: 0.12,
        gain: 0.5,
        decayS: 0.3,
      });
    },
  },
  /** A lower bell, hushed. */
  glass: {
    gain: 0.38,
    play: (context, out, at, step) => {
      const from = hz(step + 1);
      tone(context, out, at, { from, gain: 0.4, decayS: 0.6 });
      tone(context, out, at, { from: from * 2.76, gain: 0.12, decayS: 0.25 });
      tone(context, out, at, { from: from * 5.4, gain: 0.04, decayS: 0.1 });
    },
  },
  /** The chord droops away. */
  bloom: {
    gain: 0.25,
    play: (context, out, at, step) => {
      const soft = new BiquadFilterNode(context, { type: "lowpass", frequency: 1400 });
      soft.frequency.setValueAtTime(1400, at);
      soft.frequency.exponentialRampToValueAtTime(300, at + 0.8);
      soft.connect(out);
      for (const [times, gain] of [
        [1, 0.3],
        [1.004, 0.3],
        [1.5, 0.16],
      ]) {
        const from = hz(step) * times;
        tone(context, soft, at, {
          from,
          to: from * 0.75,
          bendS: 0.5,
          gain,
          attackS: 0.04,
          decayS: 1.1,
          type: "triangle",
        });
      }
    },
  },
  /** A note, then a whoosh out. */
  landing: {
    gain: 0.49,
    play: (context, out, at, step) => {
      const quieter = new GainNode(context, { gain: 0.6 });
      quieter.connect(out);
      wood(context, quieter, at, step);
      noise(context, out, at + 0.08, {
        filter: "bandpass",
        from: 500,
        to: 2600,
        q: 1.2,
        gain: 0.3,
        attackS: 0.1,
        decayS: 0.4,
      });
    },
  },
};
