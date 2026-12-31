import type { Linking } from "../settings.ts";
import { hz, noise, string, tone } from "./synth.ts";
import type { Sound } from "./synth.ts";

/** Each is made of two of something, for the two who link. */
export const LINKS: Record<Linking, Sound> = {
  /** Two notes slide into one. */
  meet: {
    gain: 0.55,
    play: (context, out, at, step) => {
      const to = hz(step + 2);
      for (const from of [to * 0.75, to * 1.335]) {
        tone(context, out, at, { from, to, bendS: 0.17, gain: 0.25, attackS: 0.03, decayS: 0.9 });
      }
      tone(context, out, at + 0.17, { from: to * 2, gain: 0.09, attackS: 0.01, decayS: 0.7 });
    },
  },
  /** Two soft notes, one for each, the second a little higher. */
  "two-notes": {
    gain: 1.45,
    play: (context, out, at, step) => {
      for (const [i, from] of [hz(step), hz(step + 2)].entries()) {
        const when = at + i * 0.09;
        tone(context, out, when, { from, gain: 0.1, attackS: 0.012, decayS: 1.4 });
        tone(context, out, when, { from: from * 2, gain: 0.025, attackS: 0.012, decayS: 0.6 });
      }
    },
  },
  /**
   * Two magnets snapping together: a faint click as they let go, then a click and a low knock about when
   * the front's dots meet. No note, so it stands apart from arrivals.
   */
  snap: {
    gain: 0.83,
    play: (context, out, at) => {
      const attackS = 0.001;
      const shut = at + 0.1;
      noise(context, out, at, {
        filter: "highpass",
        from: 2500,
        gain: 0.16,
        attackS,
        decayS: 0.025,
      });
      noise(context, out, shut, {
        filter: "highpass",
        from: 1800,
        gain: 0.3,
        attackS,
        decayS: 0.03,
      });
      tone(context, out, shut, { from: 260, to: 170, gain: 0.4, attackS: 0.002, decayS: 0.16 });
    },
  },
  /** Two plucks on a harp. */
  strings: {
    gain: 0.73,
    play: (context, out, at, step) => {
      string(context, out, at, { from: hz(step), gain: 0.6 });
      string(context, out, at + 0.075, { from: hz(step + 2), gain: 0.6 });
    },
  },
  /** A quick run of tiny notes. */
  spark: {
    gain: 0.55,
    play: (context, out, at, step) => {
      for (let i = 0; i < 4; i++) {
        const from = hz(step + i) * 2;
        tone(context, out, at + i * 0.04, { from, gain: 0.16 + i * 0.05, decayS: 0.2 + i * 0.12 });
      }
    },
  },
  /** Two notes at once, held. */
  together: {
    gain: 0.51,
    play: (context, out, at, step) => {
      for (const from of [hz(step), hz(step + 2)]) {
        tone(context, out, at, { from, gain: 0.3, attackS: 0.05, decayS: 1.2, type: "triangle" });
      }
    },
  },
};
