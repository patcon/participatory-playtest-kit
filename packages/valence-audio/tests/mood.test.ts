import { describe, expect, it } from "vite-plus/test";
import { MOOD_PRESET_IDS, moodScore } from "../src/mood/score.ts";

const C_MINOR = [48, 51, 55, 60];
const C_MAJOR = [48, 52, 55, 60];

describe("Mood Tones' score", () => {
  it("plays sad → happy's C minor slow and soft at −1, and C major fast and loud at +1", () => {
    const sad = moodScore("sad-happy", -1);
    const happy = moodScore("sad-happy", 1);
    expect(sad.chordLo).toEqual(C_MINOR);
    expect(sad.chordBlend).toBe(0);
    expect(happy.chordHi).toEqual(C_MAJOR);
    expect(happy.chordBlend).toBe(1);
    expect(sad).toMatchObject({ velocity: 38, tempo: 640, pitchBend: -0.35 });
    expect(happy).toMatchObject({ velocity: 112, tempo: 270, pitchBend: 0.35 });
  });

  it("lands on each waypoint at its valence, and between two halfway", () => {
    expect(moodScore("sad-happy", 0)).toMatchObject({ velocity: 72, tempo: 430, pitchBend: 0 });
    expect(moodScore("sad-happy", 0.5)).toMatchObject({ velocity: 92, tempo: 350 });
  });

  it("doesn't blend chords between two waypoints with the same chord", () => {
    expect(moodScore("sad-happy", -0.5).chordBlend).toBe(0);
    expect(moodScore("sad-happy", 0.5).chordBlend).toBeCloseTo(0.5);
  });

  it("is angry only on angry → happy's dark side, draining as valence rises", () => {
    expect(moodScore("angry-happy", -1).evil).toBe(1);
    const easing = moodScore("angry-happy", -0.1).evil;
    expect(easing).toBeGreaterThan(0);
    expect(easing).toBeLessThan(1);
    expect(moodScore("angry-happy", 0.5).evil).toBe(0);
    expect(moodScore("sad-happy", -1).evil).toBe(0);
  });

  it("blends sawtooth into triangle across tense → serene's first stretch", () => {
    expect(moodScore("tense-serene", -1)).toMatchObject({ waveA: "sawtooth", waveBlend: 0 });
    const mid = moodScore("tense-serene", -0.65);
    expect(mid).toMatchObject({ waveA: "sawtooth", waveB: "triangle" });
    expect(mid.waveBlend).toBeGreaterThan(0);
  });

  it("lifts eerie → wonder an octave at its bright end", () => {
    expect(moodScore("eerie-wonder", 1).chordHi).toEqual([60, 64, 67, 76]);
    expect(moodScore("eerie-wonder", -1).chordLo).toEqual([42, 45, 48, 54]);
  });

  it("holds the ends past −1 and +1", () => {
    for (const preset of MOOD_PRESET_IDS) {
      expect(moodScore(preset, -3)).toEqual(moodScore(preset, -1));
      expect(moodScore(preset, 3)).toEqual(moodScore(preset, 1));
    }
  });
});
