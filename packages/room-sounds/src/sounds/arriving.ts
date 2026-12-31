import type { ComingOrGoing } from "../settings.ts";
import { hz, noise, tone } from "./synth.ts";
import type { Play, Sound } from "./synth.ts";

/** One tap on a marimba. */
export function wood(...[context, out, at, step]: Parameters<Play>): void {
  const from = hz(step);
  tone(context, out, at, { from, gain: 0.5, decayS: 0.7 });
  tone(context, out, at, { from: from * 4, gain: 0.125, decayS: 0.16 });
  tone(context, out, at, { from: from * 9.2, gain: 0.04, decayS: 0.04 });
}

export const ARRIVING: Record<ComingOrGoing, Sound> = {
  wood: { gain: 0.41, play: wood },
  /** Two warm notes, rising. */
  hello: {
    gain: 0.53,
    play: (context, out, at, step) => {
      for (const [i, from] of [hz(step), hz(step + 2)].entries()) {
        const when = at + i * 0.12;
        tone(context, out, when, {
          from,
          gain: 0.4,
          attackS: 0.012,
          decayS: 0.9,
          type: "triangle",
        });
        tone(context, out, when, { from: from * 2, gain: 0.08, attackS: 0.012, decayS: 0.4 });
      }
    },
  },
  /** A water drop, its pitch leaping up as it lands, and its splash. */
  droplet: {
    gain: 0.61,
    play: (context, out, at, step) => {
      const [drop, splash] = [hz(step + 3), hz(step + 5)];
      tone(context, out, at, { from: drop, to: drop * 1.7, gain: 0.5, decayS: 0.26 });
      tone(context, out, at + 0.1, { from: splash, to: splash * 1.7, gain: 0.14, decayS: 0.16 });
    },
  },
  /** A small bell that rings on. */
  glass: {
    gain: 0.36,
    play: (context, out, at, step) => {
      const from = hz(step + 4);
      tone(context, out, at, { from, gain: 0.4, decayS: 2.4 });
      tone(context, out, at, { from: from * 2.76, gain: 0.18, decayS: 1.1 });
      tone(context, out, at, { from: from * 5.4, gain: 0.08, decayS: 0.4 });
    },
  },
  /** A soft chord that swells. */
  bloom: {
    gain: 0.45,
    play: (context, out, at, step) => {
      const soft = new BiquadFilterNode(context, { type: "lowpass", frequency: 1400 });
      soft.connect(out);
      for (const [times, gain] of [
        [1, 0.3],
        [1.004, 0.3],
        [1.5, 0.16],
      ]) {
        const from = hz(step) * times;
        tone(context, soft, at, { from, gain, attackS: 0.16, decayS: 1.3, type: "triangle" });
      }
    },
  },
  /** A whoosh in, then a note. */
  landing: {
    gain: 0.47,
    play: (context, out, at, step) => {
      noise(context, out, at, {
        filter: "bandpass",
        from: 2600,
        to: 500,
        q: 1.2,
        gain: 0.3,
        attackS: 0.2,
        decayS: 0.18,
      });
      wood(context, out, at + 0.22, step);
    },
  },
};
