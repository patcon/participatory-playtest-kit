import type { Sample } from "./index.ts";
import { rowsOf, weighted } from "./draw.ts";

const LEVELS = ["rural", "suburban", "urban"];
const WEIGHTS = [0.2, 0.45, 0.35];

/** Where each person grew up: rural, suburban or urban, suburban the most likely. */
export const upbringing: Sample = {
  name: "Upbringing",
  producedBy: "Where did you grow up? (mock)",
  columns: { upbringing: "label" },
  make: (ids, seed) => ({
    upbringing: {
      kind: "label",
      levels: LEVELS,
      ordered: false,
      codes: rowsOf(ids, seed, (rng) => weighted(rng, WEIGHTS)),
    },
  }),
};
