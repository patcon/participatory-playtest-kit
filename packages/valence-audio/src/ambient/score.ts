/**
 * Valence Ambient's score, from the Valence Ambient artifact: each preset is a ladder of modes over
 * valence, and curves over valence for its tempo, filter, levels and register, with an arousal layer
 * that scales them all.
 */

import type { Wave } from "../mood/score.ts";

/** A number, or a curve of `[x, y]` points, linear between them and flat past the ends. */
export type Curve = number | ReadonlyArray<readonly [x: number, y: number]>;

/** `c` at `x`. */
export function curve(c: Curve, x: number): number {
  if (typeof c === "number") {
    return c;
  }
  const first = c[0];
  if (x <= first[0]) {
    return first[1];
  }
  for (let i = 1; i < c.length; i++) {
    const [x1, y1] = c[i];
    if (x <= x1) {
      const [x0, y0] = c[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return c.at(-1)![1];
}

const MODES = {
  lydian: { name: "Lydian", intervals: [0, 2, 4, 6, 7, 9, 11] },
  ionian: { name: "Ionian", intervals: [0, 2, 4, 5, 7, 9, 11] },
  mixolydian: { name: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10] },
  dorian: { name: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10] },
  aeolian: { name: "Aeolian", intervals: [0, 2, 3, 5, 7, 8, 10] },
  phrygian: { name: "Phrygian", intervals: [0, 1, 3, 5, 7, 8, 10] },
} as const;

/** A mode on a preset's ladder, used from halfway to the stop before to halfway to the one after. */
interface Stop {
  at: number;
  name: string;
  intervals: ReadonlyArray<number>;
}

const stop = (at: number, mode: keyof typeof MODES): Stop => ({ at, ...MODES[mode] });

/** How a preset's bells move: a random walk with rests, or an arpeggio of the chord, swung. */
type MelodyStyle =
  | {
      kind: "drift";
      meanGapBeats: Curve;
      restChance: Curve;
      steps: ReadonlyArray<number>;
    }
  | {
      kind: "arp";
      stepBeats: number;
      pattern: ReadonlyArray<number>;
      restChance: Curve;
      swing: number;
    };

export interface AmbientPreset {
  label: string;
  description: string;
  /** A pitch class, 0 (C) to 11 (B). */
  defaultTonic: number;
  bpm: Curve;
  stops: ReadonlyArray<Stop>;
  drone: { level: Curve; intervals: ReadonlyArray<number> };
  pad: {
    level: Curve;
    wave: Wave;
    detuneCents: number;
    filterHz: Curve;
    attackSec: number;
    releaseSec: number;
    chordBeats: Curve;
    progression: ReadonlyArray<{ degree: number; weight: number }>;
    seventhChance: number;
    octave: number;
    /** How far the pulse ducks the pad, 0 to 1; none without a pulse. */
    pump?: Curve;
  };
  melody: {
    level: Curve;
    style: MelodyStyle;
    octave: number;
    rangeDegrees: number;
    registerShift: Curve;
    brightness: Curve;
    decaySec: Curve;
    echoChance: number;
  };
  pulse?: { kick: Curve; hat: Curve };
  reverb: { seconds: number; wet: Curve };
}

export const AMBIENT_PRESET_IDS = ["melancholic", "upbeat"] as const;
export type AmbientPresetId = (typeof AMBIENT_PRESET_IDS)[number];

export const AMBIENT_PRESETS: Record<AmbientPresetId, AmbientPreset> = {
  melancholic: {
    label: "Melancholic drift",
    description:
      "Slow pads, a drone and scattered bells. The full six-mode ladder, Phrygian to Lydian.",
    defaultTonic: 2,
    bpm: [
      [-1, 52],
      [1, 68],
    ],
    stops: [
      stop(-1, "phrygian"),
      stop(-0.6, "aeolian"),
      stop(-0.2, "dorian"),
      stop(0.2, "mixolydian"),
      stop(0.6, "ionian"),
      stop(1, "lydian"),
    ],
    drone: { level: 0.14, intervals: [0, 7, 12] },
    pad: {
      level: 0.15,
      wave: "sawtooth",
      detuneCents: 8,
      filterHz: [
        [-1, 450],
        [1, 2450],
      ],
      attackSec: 3.5,
      releaseSec: 4,
      chordBeats: 9,
      progression: [
        { degree: 0, weight: 3 },
        { degree: 3, weight: 1 },
        { degree: 4, weight: 1 },
        { degree: 5, weight: 2 },
        { degree: 1, weight: 1 },
        { degree: 2, weight: 1 },
        { degree: 6, weight: 1 },
      ],
      seventhChance: 0.4,
      octave: 3,
    },
    melody: {
      level: 0.16,
      style: {
        kind: "drift",
        meanGapBeats: 1.7,
        restChance: 0.22,
        steps: [-2, -1, -1, 1, 1, 2, 0, 3, -3],
      },
      octave: 4,
      rangeDegrees: 9,
      registerShift: [
        [-1, -3],
        [1, 3],
      ],
      brightness: [
        [-1, 0.06],
        [1, 0.2],
      ],
      decaySec: 5,
      echoChance: 0.12,
    },
    reverb: { seconds: 5.5, wet: 0.6 },
  },
  upbeat: {
    label: "Upbeat pulse",
    description:
      "A soft four-on-the-floor, pumping pads and a swung arpeggio. Never darker than Dorian.",
    defaultTonic: 7,
    bpm: [
      [-1, 96],
      [1, 124],
    ],
    stops: [stop(-1, "dorian"), stop(-0.33, "mixolydian"), stop(0.33, "ionian"), stop(1, "lydian")],
    drone: { level: 0.06, intervals: [0, 7] },
    pad: {
      level: 0.13,
      wave: "triangle",
      detuneCents: 6,
      filterHz: [
        [-1, 900],
        [1, 3400],
      ],
      attackSec: 0.4,
      releaseSec: 1.2,
      chordBeats: 8,
      progression: [
        { degree: 0, weight: 3 },
        { degree: 3, weight: 2 },
        { degree: 4, weight: 2 },
        { degree: 5, weight: 2 },
        { degree: 1, weight: 1 },
      ],
      seventhChance: 0.5,
      octave: 3,
      pump: [
        [-1, 0.35],
        [1, 0.6],
      ],
    },
    melody: {
      level: 0.13,
      style: {
        kind: "arp",
        stepBeats: 0.5,
        pattern: [0, 1, 2, 3, 2, 1, 4, 2],
        restChance: [
          [-1, 0.35],
          [1, 0.08],
        ],
        swing: 0.12,
      },
      octave: 4,
      rangeDegrees: 9,
      registerShift: [
        [-1, 0],
        [1, 3],
      ],
      brightness: [
        [-1, 0.15],
        [1, 0.35],
      ],
      decaySec: [
        [-1, 1.6],
        [1, 0.9],
      ],
      echoChance: 0.2,
    },
    pulse: {
      kick: [
        [-1, 0.25],
        [1, 0.45],
      ],
      hat: [
        [-1, 0.03],
        [1, 0.09],
      ],
    },
    reverb: { seconds: 3, wet: 0.35 },
  },
};

/** What arousal scales, each a curve over arousal from 0 (calmer than designed) to 1 (busier). */
export const AROUSAL = {
  tempo: [
    [0, 0.85],
    [1, 1.25],
  ],
  density: [
    [0, 0.6],
    [1, 1.7],
  ],
  harmonicRate: [
    [0, 0.7],
    [1, 1.6],
  ],
  attack: [
    [0, 1.5],
    [1, 0.35],
  ],
  loudness: [
    [0, 0.8],
    [1, 1.15],
  ],
  pulse: [
    [0, 0.4],
    [1, 1.5],
  ],
  filter: [
    [0, 0.75],
    [1, 1.5],
  ],
  articulation: [
    [0, 1.3],
    [1, 0.55],
  ],
} as const satisfies Record<string, Curve>;

export type ArousalKey = keyof typeof AROUSAL;

/**
 * Where Ambient's arousal comes from: none, the preset as designed; a rise from 0 at neutral
 * valence to `dark` at −1 and `bright` at +1; or a fixed value. Each from 0 to 1.
 */
export type ArousalSource =
  | { source: "preset" }
  | { source: "infer"; dark: number; bright: number }
  | { source: "manual"; value: number };

/** The arousal `source` gives at `valence`, or null for the preset as designed. */
export function arousalOf(source: ArousalSource, valence: number): number | null {
  switch (source.source) {
    case "preset":
      return null;
    case "manual":
      return source.value;
    case "infer":
      return Math.min(1, valence < 0 ? -valence * source.dark : valence * source.bright);
  }
}

/** The ladder's stop for `valence`: the nearest, changing halfway between two. */
export function stopIndex(stops: ReadonlyArray<Stop>, valence: number): number {
  const i = stops.findIndex(
    (s, k) => k < stops.length - 1 && valence < (s.at + stops[k + 1].at) / 2,
  );
  return i === -1 ? stops.length - 1 : i;
}

/** Ambient's options other than its preset and tonic, as the score reads them. */
export interface ScoreOptions {
  /** Whether the curves follow valence; without, they hold their value at 0 and only the mode moves. */
  cues: boolean;
  arousal: ArousalSource;
}

/** Everything the shell plays from at one valence, arousal applied. */
export interface AmbientScore {
  stop: number;
  mode: string;
  intervals: ReadonlyArray<number>;
  arousal: number | null;
  /** Each arousal multiplier: all 1 with the preset as designed. */
  multipliers: Record<ArousalKey, number>;
  secondsPerBeat: number;
  /** A multiplier on the volume. */
  loudness: number;
  padFilterHz: number;
  levels: { pad: number; melody: number; drone: number; reverb: number };
  padAttackSec: number;
  chordSeconds: number;
  /** How far the pulse ducks the pad, 0 to 0.95. */
  pump: number;
  /** The chance an arp step or a drift note sounds, given it isn't a pattern rest. */
  noteChance: number;
  /** A drift's mean gap between notes, in beats; unused by an arp. */
  driftGapBeats: number;
  echoChance: number;
  registerShift: number;
  brightness: number;
  bellDecaySec: number;
  pulse: { kick: number; hat: number } | null;
}

/** What `preset` plays at `valence` (−1 to +1) under `options`. */
export function ambientScore(
  preset: AmbientPresetId,
  valence: number,
  options: ScoreOptions,
): AmbientScore {
  const p = AMBIENT_PRESETS[preset];
  const at = (c: Curve) => curve(c, options.cues ? valence : 0);
  const arousal = arousalOf(options.arousal, valence);
  const by = (k: ArousalKey) => (arousal === null ? 1 : curve(AROUSAL[k], arousal));
  const m: Record<ArousalKey, number> = {
    tempo: by("tempo"),
    density: by("density"),
    harmonicRate: by("harmonicRate"),
    attack: by("attack"),
    loudness: by("loudness"),
    pulse: by("pulse"),
    filter: by("filter"),
    articulation: by("articulation"),
  };
  const secondsPerBeat = 60 / Math.max(20, at(p.bpm) * m.tempo);
  const i = stopIndex(p.stops, valence);
  const { style } = p.melody;
  return {
    stop: i,
    mode: p.stops[i].name,
    intervals: p.stops[i].intervals,
    arousal,
    multipliers: m,
    secondsPerBeat,
    loudness: m.loudness,
    padFilterHz: Math.min(16_000, at(p.pad.filterHz) * m.filter),
    levels: {
      pad: at(p.pad.level),
      melody: at(p.melody.level),
      drone: at(p.drone.level),
      reverb: at(p.reverb.wet),
    },
    padAttackSec: Math.max(0.01, p.pad.attackSec * m.attack),
    chordSeconds: Math.max(0.5, at(p.pad.chordBeats) / m.harmonicRate) * secondsPerBeat,
    pump: p.pad.pump === undefined ? 0 : Math.min(0.95, at(p.pad.pump)),
    noteChance:
      style.kind === "arp"
        ? (1 - at(style.restChance)) * Math.min(1, m.density)
        : 1 - at(style.restChance),
    driftGapBeats: style.kind === "drift" ? at(style.meanGapBeats) / m.density : 0,
    echoChance: p.melody.echoChance * m.density,
    registerShift: Math.round(at(p.melody.registerShift)),
    brightness: at(p.melody.brightness),
    bellDecaySec: Math.max(0.15, at(p.melody.decaySec) * m.articulation),
    pulse: p.pulse ? { kick: at(p.pulse.kick) * m.pulse, hat: at(p.pulse.hat) * m.pulse } : null,
  };
}
