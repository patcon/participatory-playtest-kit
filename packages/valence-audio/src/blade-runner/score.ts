/**
 * Blade Runner's score, from the Valence Rooms artifact's Long swell room, variant 4: string chords
 * that swell from dread to Lydian wonder as valence rises, and a held tremolo layer over the tonic
 * that stirs only while valence moves.
 */

/** The tonic, D2, as a MIDI note. */
export const TONIC = 38;
/** Each chord's length: 8 beats at 60 bpm. */
export const CHORD_SECONDS = 8;

/** A chord's quality: its intervals over the root, the fourth an added note an octave down. */
const QUALITIES = {
  m: [0, 3, 7],
  M: [0, 4, 7],
  m9: [0, 3, 7, 14],
  add9: [0, 4, 7, 14],
  maj7: [0, 4, 7, 11],
} as const;

type Quality = keyof typeof QUALITIES;

/** The progressions, darkest first, each a band of valence a fifth of the range wide. */
const BANDS: ReadonlyArray<{ name: string; chords: ReadonlyArray<[root: number, Quality]> }> = [
  {
    name: "i – ♭VI – iv – ♭II",
    chords: [
      [0, "m"],
      [8, "M"],
      [5, "m"],
      [1, "M"],
    ],
  },
  {
    name: "i – ♭VI – ♭III – ♭VII",
    chords: [
      [0, "m"],
      [8, "M"],
      [3, "M"],
      [10, "M"],
    ],
  },
  {
    name: "i – IV – i – ♭VII",
    chords: [
      [0, "m9"],
      [5, "M"],
      [0, "m9"],
      [10, "M"],
    ],
  },
  {
    name: "I – V – vi – IV",
    chords: [
      [0, "M"],
      [7, "M"],
      [9, "m"],
      [5, "M"],
    ],
  },
  {
    name: "I – IV – II – I",
    chords: [
      [0, "add9"],
      [5, "maj7"],
      [2, "M"],
      [0, "add9"],
    ],
  },
];

const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const smoothstep = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
/** Valence from 0 to 1. */
const unit = (valence: number) => (clamp(valence, -1, 1) + 1) / 2;

/** One chord's swell. */
export interface Chord {
  /** Its progression's name, as roman numerals. */
  band: string;
  /** MIDI notes: the root, its octave, the fifth, the third above, and the quality's added note. */
  notes: ReadonlyArray<number>;
  /** Where its lowpass opens to, from 300 Hz. */
  peakHz: number;
  /** A vibrato line a third above the top, only while valence is above 0. */
  lead: { note: number; level: number } | null;
}

/** The `index`th chord (counting from 0, cycling through four) of the band `valence` falls in. */
export function chordAt(valence: number, index: number): Chord {
  const u = unit(valence);
  const band = BANDS[Math.min(BANDS.length - 1, Math.floor(u * BANDS.length))];
  const [root, quality] = band.chords[index % band.chords.length];
  // Roots above a tritone voice below the tonic.
  const r = root > 6 ? root - 12 : root;
  const q: ReadonlyArray<number> = QUALITIES[quality];
  const notes = [TONIC + r, TONIC + 12 + r, TONIC + 12 + r + q[2], TONIC + 24 + r + q[1]];
  if (q[3] !== undefined) {
    notes.push(TONIC + 12 + r + q[3]);
  }
  return {
    band: band.name,
    notes,
    peakHz: lerp(900, 3800, u),
    lead: valence > 0 ? { note: TONIC + 36 + r + q[1], level: 0.035 * valence } : null,
  };
}

/** The held layer's third over the tonic, in semitones: minor below −0.3, major above 0.3, bending between. */
export const thirdAt = (valence: number) => lerp(3, 4, smoothstep(-0.3, 0.3, valence));

/** The held layer's top voice over the tonic, in semitones: ♭9 at −1, 9 through the middle, ♯11 at +1. */
export function topAt(valence: number): number {
  if (valence < -0.5) {
    return lerp(13, 14, smoothstep(-1, -0.5, valence));
  }
  if (valence < 0.5) {
    return 14;
  }
  return lerp(14, 18, smoothstep(0.5, 1, valence));
}

/**
 * How fast valence is moving, for the held layer. The artifact read raw deltas from a slider at
 * input-event rate; a room's mean arrives in batches about every 50 ms, so a 50 ms tick sees 0, 1 or 2
 * of them, and a peak-hold on raw deltas latches the doubled ones. So speed is read from a follower
 * on valence, which spreads each batch's step over `FOLLOW` seconds, then peak-held.
 */
export interface Motion {
  /** The follower, or null before the first valence and after a null. */
  smooth: number | null;
  /** Peak-held speed, in valence per second. */
  speed: number;
  /** The direction it last moved: −1, 0 or +1. */
  dir: number;
  /** The audio clock at the last step, in seconds. */
  at: number;
}

/** The follower's time constant, in seconds. */
const FOLLOW = 0.15;
/** How fast held speed decays once motion stops: the artifact's 1.6 s and 0.5 s decays in series. */
const DECAY = 0.38;
/** The speed, in valence per second, at which the layer is fully stirred. */
const FULL = 0.9;
/** The most speed counts for, so a jump can't hold the layer up for long. */
const MAX_SPEED = 3;

export const STILL: Motion = { smooth: null, speed: 0, dir: 0, at: 0 };

export interface MotionStep {
  motion: Motion;
  /** From 0 (still) to 1 (moving at `FULL` or faster). */
  k: number;
  /** The direction it last moved: −1, 0 or +1. */
  dir: number;
}

/**
 * One step of the motion estimate at audio time `now`. A null valence resets it, so a return after
 * one starts still rather than reading the gap as a leap.
 */
export function motionStep(motion: Motion, valence: number | null, now: number): MotionStep {
  if (valence === null) {
    return { motion: { ...STILL, at: now }, k: 0, dir: 0 };
  }
  if (motion.smooth === null) {
    return { motion: { ...motion, smooth: valence, speed: 0, at: now }, k: 0, dir: motion.dir };
  }
  const dt = Math.max(0.001, now - motion.at);
  const smooth = motion.smooth + (valence - motion.smooth) * (1 - Math.exp(-dt / FOLLOW));
  const moved = smooth - motion.smooth;
  const speed = Math.max(
    Math.min(Math.abs(moved) / dt, MAX_SPEED),
    motion.speed * Math.exp(-dt / DECAY),
  );
  const dir = moved === 0 ? motion.dir : Math.sign(moved);
  return { motion: { smooth, speed, dir, at: now }, k: Math.min(1, speed / FULL), dir };
}

/** The held layer at stir `k` (0 to 1), moving in `dir`, at `valence`. */
export interface Layer {
  gain: number;
  /** How quickly the gain glides there, in seconds: quick to stir, slower to settle. */
  gainGlide: number;
  tremHz: number;
  filterHz: number;
  /** −1 (left) to +1 (right), toward the side valence is moving to. */
  pan: number;
}

export function layerAt(k: number, dir: number, valence: number): Layer {
  return {
    gain: 0.24 * k * k,
    gainGlide: k > 0.05 ? 0.08 : 0.35,
    tremHz: 6 + 8 * k,
    filterHz: lerp(1200, 2600, unit(valence)) + 1400 * k,
    pan: 0.55 * dir * k,
  };
}
