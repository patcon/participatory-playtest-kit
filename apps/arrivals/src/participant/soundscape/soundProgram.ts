const SILENT_DB = -80;

/** `[fill, dB]` points, in rising fill. Plain arrays rather than tuples, so a JSON import type-checks against it. */
export type Curve = ReadonlyArray<ReadonlyArray<number>>;

function point(curve: Curve, index: number): [number, number] {
  const [at = 0, db = SILENT_DB] = curve[index] ?? [];
  return [at, db];
}

export interface Layer {
  file: string;
  gain: Curve;
  pan?: number;
  outlastsFinale?: boolean;
}

export interface Calls {
  gainDb: number;
  perSecond: { atEmpty: number; atFull: number; curve: number };
  loudness: Curve;
  distance: { min: number; max: number; nearingWhenFull: number };
  pools: ReadonlyArray<{ from: number; files: ReadonlyArray<string> }>;
}

export interface Cue {
  at: number;
  file: string;
  gainDb: number;
  pan: number;
  distance: number;
}

export interface Finale {
  cutS: number;
  hit: { file: string; gainDb: number };
  tail: ReadonlyArray<{ file: string; gainDb: number }>;
}

export interface SoundProgram {
  baseUrl: string;
  outputGainDb: number;
  busGain: Curve;
  layers: ReadonlyArray<Layer>;
  calls: Calls;
  cues: ReadonlyArray<Cue>;
  finale: Finale;
}

export function dbToGain(db: number): number {
  return db <= SILENT_DB ? 0 : 10 ** (db / 20);
}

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

export function callsPerSecond(
  { atEmpty, atFull, curve }: Calls["perSecond"],
  fill: number,
): number {
  return atEmpty + (atFull - atEmpty) * fill ** curve;
}

export function callFiles(pools: Calls["pools"], fill: number): Array<string> {
  return pools.filter(({ from }) => fill >= from).flatMap(({ files }) => files);
}

export function callDistance(
  { min, max, nearingWhenFull }: Calls["distance"],
  fill: number,
  random: number,
): number {
  return (min + (max - min) * random) * (1 - nearingWhenFull * fill);
}

export function crossedCues(cues: ReadonlyArray<Cue>, from: number, to: number): Array<Cue> {
  return cues.filter(({ at }) => from < at && at <= to);
}

export interface DistanceEffect {
  attenuationDb: number;
  lowpassHz: number;
}

export function distanceEffect(distance: number): DistanceEffect {
  return { attenuationDb: -14 * distance, lowpassHz: 9000 - 6500 * distance };
}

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
