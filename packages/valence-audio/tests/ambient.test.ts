import { describe, expect, it } from "vite-plus/test";
import {
  ambientScore,
  arousalOf,
  curve,
  stopIndex,
  AMBIENT_PRESETS,
} from "../src/ambient/score.ts";
import type { ScoreOptions } from "../src/ambient/score.ts";

const AS_DESIGNED: ScoreOptions = { cues: true, arousal: { source: "preset" } };

describe("curve", () => {
  const c = [
    [-1, 10],
    [0, 20],
    [1, 40],
  ] as const;

  it("is linear between points and flat past the ends", () => {
    expect(curve(c, -0.5)).toBe(15);
    expect(curve(c, 0.5)).toBe(30);
    expect(curve(c, -2)).toBe(10);
    expect(curve(c, 2)).toBe(40);
  });

  it("is a number wherever, given one", () => {
    expect(curve(0.3, -1)).toBe(0.3);
    expect(curve(0.3, 1)).toBe(0.3);
  });
});

describe("Ambient's mode", () => {
  it("runs melancholic drift from Phrygian at −1 to Lydian at +1", () => {
    expect(ambientScore("melancholic", -1, AS_DESIGNED).mode).toBe("Phrygian");
    expect(ambientScore("melancholic", 1, AS_DESIGNED).mode).toBe("Lydian");
    expect(ambientScore("melancholic", 1, AS_DESIGNED).intervals).toEqual([0, 2, 4, 6, 7, 9, 11]);
  });

  it("never goes darker than Dorian in upbeat pulse", () => {
    expect(ambientScore("upbeat", -1, AS_DESIGNED).mode).toBe("Dorian");
    expect(ambientScore("upbeat", 1, AS_DESIGNED).mode).toBe("Lydian");
  });

  it("changes stop halfway between two", () => {
    const { stops } = AMBIENT_PRESETS.melancholic;
    expect(stopIndex(stops, -0.81)).toBe(0);
    expect(stopIndex(stops, -0.79)).toBe(1);
    expect(stopIndex(stops, 0)).toBe(3);
  });

  it("follows valence even with the cues off", () => {
    const frozen = { ...AS_DESIGNED, cues: false };
    expect(ambientScore("melancholic", -1, frozen).mode).toBe("Phrygian");
    expect(ambientScore("melancholic", 1, frozen).mode).toBe("Lydian");
  });
});

describe("Ambient's cues", () => {
  it("speed up, open the filter and raise the register as valence rises", () => {
    const dark = ambientScore("melancholic", -1, AS_DESIGNED);
    const bright = ambientScore("melancholic", 1, AS_DESIGNED);
    expect(dark.secondsPerBeat).toBeCloseTo(60 / 52);
    expect(bright.secondsPerBeat).toBeCloseTo(60 / 68);
    expect(dark.padFilterHz).toBe(450);
    expect(bright.padFilterHz).toBe(2450);
    expect(dark.registerShift).toBe(-3);
    expect(bright.registerShift).toBe(3);
  });

  it("hold at their value for 0 when frozen", () => {
    const frozen = { ...AS_DESIGNED, cues: false };
    const atZero = ambientScore("melancholic", 0, AS_DESIGNED);
    for (const v of [-1, 1]) {
      const score = ambientScore("melancholic", v, frozen);
      expect(score.secondsPerBeat).toBe(atZero.secondsPerBeat);
      expect(score.padFilterHz).toBe(atZero.padFilterHz);
      expect(score.registerShift).toBe(atZero.registerShift);
    }
  });

  it("give only upbeat pulse a pulse and a pump", () => {
    expect(ambientScore("melancholic", 0, AS_DESIGNED)).toMatchObject({ pulse: null, pump: 0 });
    const upbeat = ambientScore("upbeat", 1, AS_DESIGNED);
    expect(upbeat.pulse).toEqual({ kick: 0.45, hat: 0.09 });
    expect(upbeat.pump).toBe(0.6);
  });
});

describe("Ambient's arousal", () => {
  it("leaves the preset as designed by default: no arousal, every multiplier 1", () => {
    const score = ambientScore("upbeat", 0.7, AS_DESIGNED);
    expect(score.arousal).toBeNull();
    expect(Object.values(score.multipliers).every((m) => m === 1)).toBe(true);
    expect(score.loudness).toBe(1);
  });

  it("infers a rise from 0 at neutral to each side's height at −1 and +1", () => {
    const infer = { source: "infer", dark: 0.4, bright: 1 } as const;
    expect(arousalOf(infer, 0)).toBe(0);
    expect(arousalOf(infer, -1)).toBe(0.4);
    expect(arousalOf(infer, 0.5)).toBe(0.5);
    expect(arousalOf(infer, 1)).toBe(1);
  });

  it("speeds up and quickens the chords when inferred high, slows down when set low by hand", () => {
    const designed = ambientScore("melancholic", 1, AS_DESIGNED);
    const aroused = ambientScore("melancholic", 1, {
      cues: true,
      arousal: { source: "infer", dark: 1, bright: 1 },
    });
    const calm = ambientScore("melancholic", 1, {
      cues: true,
      arousal: { source: "manual", value: 0 },
    });
    expect(aroused.secondsPerBeat).toBeCloseTo(designed.secondsPerBeat / 1.25);
    expect(aroused.chordSeconds).toBeLessThan(designed.chordSeconds);
    expect(calm.secondsPerBeat).toBeCloseTo(designed.secondsPerBeat / 0.85);
    expect(calm.padAttackSec).toBeCloseTo(designed.padAttackSec * 1.5);
  });
});
