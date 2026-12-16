import { seededRng } from "../rng.ts";
import type { Sample } from "./index.ts";
import { gaussian, rowsOf } from "./draw.ts";

const DIMS = 10;
const CLUSTERS = ["A", "B", "C"];

/** Each component's spread is three quarters of the one before, as a PCA's are in decreasing order. */
const spreadOf = (k: number) => 0.75 ** k;

/**
 * An opinion survey reduced by PCA: each person's 10 components, drawn around one of 3 opinion
 * clusters, which cluster that was, and how many statements they voted on. The clusters' centres
 * come from `seed`, so another seed is another survey.
 */
export const opinions: Sample = {
  name: "Opinions",
  producedBy: "Opinion survey (mock)",
  columns: { pca: "vector", cluster: "label", participation: "number" },
  make: (ids, seed) => {
    const centreRng = seededRng(seed);
    const centres = CLUSTERS.map(() =>
      Array.from({ length: DIMS }, (_, k) => gaussian(centreRng) * 2 * spreadOf(k)),
    );
    const rows = rowsOf(ids, seed, (rng) => {
      const cluster = Math.floor(rng() * CLUSTERS.length);
      const centre = centres[cluster] ?? [];
      return {
        cluster,
        pca: centre.map((mean, k) => mean + gaussian(rng) * spreadOf(k)),
        participation: Math.max(0, Math.round(25 + 5 * cluster + gaussian(rng) * 8)),
      };
    });
    return {
      pca: { kind: "vector", dims: DIMS, values: rows.map((row) => row.pca) },
      cluster: {
        kind: "label",
        levels: CLUSTERS,
        ordered: false,
        codes: rows.map((row) => row.cluster),
      },
      participation: { kind: "number", values: rows.map((row) => row.participation) },
    };
  },
};
