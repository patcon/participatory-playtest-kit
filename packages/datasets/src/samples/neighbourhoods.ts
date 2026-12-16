import type { Sample } from "./index.ts";
import { gaussian, rowsOf } from "./draw.ts";

/** Four Toronto neighbourhoods, as [latitude, longitude]. */
const CENTRES: ReadonlyArray<readonly [number, number]> = [
  [43.6547, -79.4005],
  [43.6677, -79.2969],
  [43.6376, -79.4209],
  [43.6626, -79.3326],
];

/** About 600 m, in degrees of latitude and of longitude at Toronto. */
const SPREAD: readonly [number, number] = [0.0055, 0.0075];

/** Where each person lives: a point scattered around one of four neighbourhoods in one city. */
export const neighbourhoods: Sample = {
  name: "Neighbourhoods",
  producedBy: "Where do you live? (mock)",
  columns: { latlon: "vector" },
  make: (ids, seed) => ({
    latlon: {
      kind: "vector",
      dims: 2,
      geo: true,
      values: rowsOf(ids, seed, (rng) => {
        const [lat, lon] = CENTRES[Math.floor(rng() * CENTRES.length)] ?? [0, 0];
        return [lat + gaussian(rng) * SPREAD[0], lon + gaussian(rng) * SPREAD[1]];
      }),
    },
  }),
};
