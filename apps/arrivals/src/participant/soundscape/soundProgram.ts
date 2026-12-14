/**
 * A sound program: recordings layered by how full the room is (`fill`, 0 to 1), then a finale.
 * Authored as JSON (see jungle.json); every level is in decibels, and every curve is a list of
 * `[fill, dB]` points, held flat beyond its ends. -80 dB or lower is silent.
 */

const SILENT_DB = -80;

/** `[fill, dB]` points, in rising fill. Plain arrays rather than tuples, so a JSON import type-checks against it. */
export type Curve = ReadonlyArray<ReadonlyArray<number>>;

function point(curve: Curve, index: number): [number, number] {
  const [at = 0, db = SILENT_DB] = curve[index] ?? [];
  return [at, db];
}

/** A recording that loops for as long as the program plays, its level following the fill. */
export interface Layer {
  file: string;
  gain: Curve;
  pan?: number;
  /** Carries on through the finale (holding, then fading with the tail) rather than stopping at the hit. */
  outlastsFinale?: boolean;
}

/** One-shot calls, scattered at random: more often, louder and closer as the room fills. */
export interface Calls {
  /** Every call's level before `loudness`; the files themselves peak at 0.9. */
  gainDb: number;
  /** `atEmpty + (atFull - atEmpty) * fill ** curve` calls a second. */
  perSecond: { atEmpty: number; atFull: number; curve: number };
  loudness: Curve;
  /** Each call's distance is random in [min, max], brought in by `nearingWhenFull` of itself at full. */
  distance: { min: number; max: number; nearingWhenFull: number };
  /** Files a call is drawn from: each pool joins in from its `from` fill. */
  pools: ReadonlyArray<{ from: number; files: ReadonlyArray<string> }>;
}

/** A one-shot that plays once as the fill rises past `at`. */
export interface Cue {
  at: number;
  file: string;
  gainDb: number;
  pan: number;
  /** 0 (close) to 1 (far): quieter, and duller. */
  distance: number;
}

export interface Finale {
  /** How long everything but the layers that outlast it takes to fall silent after the hit. */
  cutS: number;
  hit: { file: string; gainDb: number };
  /** Starts with the hit, holds, then fades out (the timing is the arrival's own: see finale.ts). */
  tail: ReadonlyArray<{ file: string; gainDb: number }>;
}

export interface SoundProgram {
  /** Where the files are, relative to the app's base URL; each is `<file>.mp3`. */
  baseUrl: string;
  /** The level of everything but the finale's hit and tail. */
  outputGainDb: number;
  /** A swell over the whole program by fill, on top of each layer's own. */
  busGain: Curve;
  layers: ReadonlyArray<Layer>;
  calls: Calls;
  cues: ReadonlyArray<Cue>;
  finale: Finale;
}

export function dbToGain(db: number): number {
  return db <= SILENT_DB ? 0 : 10 ** (db / 20);
}

/** The curve's level at `fill`, in dB: straight lines between its points. */
export function curveDb(curve: Curve, fill: number): number {
  const after = curve.findIndex(([at = 0]) => at >= fill);
  if (after === -1) {
    return point(curve, curve.length - 1)[1];
  }
  const [x1, y1] = point(curve, after);
  if (after === 0) {
    return y1;
  }
  const [x0, y0] = point(curve, after - 1);
  return y0 + ((y1 - y0) * (fill - x0)) / (x1 - x0);
}

/** How many calls a second at `fill`. */
export function callsPerSecond(
  { atEmpty, atFull, curve }: Calls["perSecond"],
  fill: number,
): number {
  return atEmpty + (atFull - atEmpty) * fill ** curve;
}

/** Every file a call can be drawn from at `fill`. */
export function callFiles(pools: Calls["pools"], fill: number): Array<string> {
  return pools.filter(({ from }) => fill >= from).flatMap(({ files }) => files);
}

/** A call's distance at `fill`, from `random` in [0, 1). */
export function callDistance(
  { min, max, nearingWhenFull }: Calls["distance"],
  fill: number,
  random: number,
): number {
  return (min + (max - min) * random) * (1 - nearingWhenFull * fill);
}

/** The cues the fill passes going from `from` up to `to`; none when it falls. */
export function crossedCues(cues: ReadonlyArray<Cue>, from: number, to: number): Array<Cue> {
  return cues.filter(({ at }) => from < at && at <= to);
}

/** How a sound is heard from a distance: quieter, and duller. */
export interface DistanceEffect {
  attenuationDb: number;
  lowpassHz: number;
}

/** How a sound at `distance` (0 to 1) is heard: quieter by up to 14 dB, and duller. */
export function distanceEffect(distance: number): DistanceEffect {
  return { attenuationDb: -14 * distance, lowpassHz: 9000 - 6500 * distance };
}

/** Every file the program plays, once each. */
export function programFiles(program: SoundProgram): Array<string> {
  const { layers, calls, cues, finale } = program;
  return [
    ...new Set([
      ...layers.map(({ file }) => file),
      ...calls.pools.flatMap(({ files }) => files),
      ...cues.map(({ file }) => file),
      finale.hit.file,
      ...finale.tail.map(({ file }) => file),
    ]),
  ];
}
