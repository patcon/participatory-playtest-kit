/**
 * Mood Tones' score, from the reaction canvas's `plugins/moodTones`: each preset is a run of
 * waypoints from −1 to +1, and a valence picks the chord, loudness, tempo and timbre between the two
 * either side of it.
 */

/** An oscillator's wave, as Web Audio names it. */
export type Wave = "sine" | "square" | "sawtooth" | "triangle";

/** A timbre: an oscillator's wave, or `angry`, detuned saws and inharmonic FM over a triangle. */
export type MoodTimbre = "triangle" | "sawtooth" | "angry";

/** One point on a preset's run, at `t` from 0 (valence −1) to 1 (+1). */
interface Waypoint {
  t: number;
  /** MIDI notes, played one at a time, round and round. */
  chord: ReadonlyArray<number>;
  /** 0 to 127. */
  velocity: number;
  /** Milliseconds between notes. */
  tempo: number;
  /** In whole tones: each note is bent by twice this many semitones. */
  pitchBend: number;
  timbre: MoodTimbre;
  octShift: number;
}

export interface MoodPreset {
  label: string;
  waypoints: ReadonlyArray<Waypoint>;
}

export const MOOD_PRESET_IDS = [
  "sad-happy",
  "angry-happy",
  "tense-serene",
  "eerie-wonder",
] as const;
export type MoodPresetId = (typeof MOOD_PRESET_IDS)[number];

const C_MIN = [48, 51, 55, 60];
const C_MAJ = [48, 52, 55, 60];
const G_MIN = [43, 46, 50, 55];

const wp = (
  t: number,
  chord: ReadonlyArray<number>,
  velocity: number,
  tempo: number,
  pitchBend: number,
  timbre: MoodTimbre,
  octShift = 0,
): Waypoint => ({ t, chord, velocity, tempo, pitchBend, timbre, octShift });

/** The reaction canvas's four, each from its dark end to its bright one. */
export const MOOD_PRESETS: Record<MoodPresetId, MoodPreset> = {
  "sad-happy": {
    label: "Sad → happy",
    waypoints: [
      wp(0, C_MIN, 38, 640, -0.35, "triangle"),
      wp(0.5, C_MIN, 72, 430, 0, "triangle"),
      wp(1, C_MAJ, 112, 270, 0.35, "triangle"),
    ],
  },
  "angry-happy": {
    label: "Angry → happy",
    waypoints: [
      wp(0, [36, 39, 43, 48], 82, 240, 0, "angry"),
      wp(0.35, G_MIN, 74, 360, 0, "angry"),
      wp(0.55, G_MIN, 64, 430, 0, "triangle"),
      wp(0.75, [45, 48, 52, 57], 72, 370, 0.1, "triangle"),
      wp(1, C_MAJ, 108, 290, 0.3, "triangle"),
    ],
  },
  "tense-serene": {
    label: "Tense → serene",
    waypoints: [
      wp(0, [48, 53, 56, 62], 95, 220, 0.5, "sawtooth"),
      wp(0.35, [48, 51, 55, 58], 72, 400, 0.2, "triangle"),
      wp(0.65, [48, 52, 55, 59], 52, 560, 0, "triangle"),
      wp(1, C_MAJ, 36, 800, -0.1, "triangle"),
    ],
  },
  "eerie-wonder": {
    label: "Eerie → wonder",
    waypoints: [
      wp(0, [42, 45, 48, 54], 44, 700, -0.2, "sawtooth"),
      wp(0.5, [48, 51, 55, 62], 65, 450, 0.15, "triangle"),
      wp(1, [48, 52, 55, 64], 100, 260, 0.4, "triangle", 1),
    ],
  },
};

/** What to play at one valence: two chords to pick between, and how each note sounds. */
export interface MoodStep {
  /** The chords either side, shifted by the octave. */
  chordLo: ReadonlyArray<number>;
  chordHi: ReadonlyArray<number>;
  /** The chance a note comes from `chordHi` rather than `chordLo`: 0 when they're the same chord. */
  chordBlend: number;
  velocity: number;
  tempo: number;
  pitchBend: number;
  /** The waves either side, `angry` played as a triangle under its own layer. */
  waveA: Wave;
  waveB: Wave;
  /** How far towards `waveB`: 0 when they're the same. */
  waveBlend: number;
  /** How loud the angry layer is, 0 to 1. */
  evil: number;
}

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const waveOf = (timbre: MoodTimbre): Wave => (timbre === "angry" ? "triangle" : timbre);
const evilOf = (timbre: MoodTimbre) => (timbre === "angry" ? 1 : 0);
const sameChord = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.length === b.length && a.every((note, i) => note === b[i]);

/** The step `preset` plays at `valence` (−1 to +1), between the waypoints either side of it. */
export function moodScore(preset: MoodPresetId, valence: number): MoodStep {
  const wps = MOOD_PRESETS[preset].waypoints;
  const t = (Math.max(-1, Math.min(1, valence)) + 1) / 2;
  const i = Math.max(
    0,
    wps.findIndex((_, k) => k < wps.length - 1 && t <= wps[k + 1].t),
  );
  const lo = wps[i];
  const hi = wps[Math.min(i + 1, wps.length - 1)];
  const f = hi.t === lo.t ? 0 : Math.max(0, Math.min(1, (t - lo.t) / (hi.t - lo.t)));
  const octave = (f < 0.5 ? lo : hi).octShift * 12;
  return {
    chordLo: lo.chord.map((n) => n + octave),
    chordHi: hi.chord.map((n) => n + octave),
    chordBlend: sameChord(lo.chord, hi.chord) ? 0 : f,
    velocity: Math.round(lerp(lo.velocity, hi.velocity, f)),
    tempo: Math.round(lerp(lo.tempo, hi.tempo, f)),
    pitchBend: lerp(lo.pitchBend, hi.pitchBend, f),
    waveA: waveOf(lo.timbre),
    waveB: waveOf(hi.timbre),
    waveBlend: lo.timbre === hi.timbre ? 0 : f,
    evil: lerp(evilOf(lo.timbre), evilOf(hi.timbre), f),
  };
}
