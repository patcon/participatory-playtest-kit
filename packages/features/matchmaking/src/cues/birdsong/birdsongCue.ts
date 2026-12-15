import { deal } from "../../matching/rng.ts";
import type { Rng } from "../../matching/rng.ts";

/**
 * The bundled recordings (`recordings/<id>.mp3`, credited in its ATTRIBUTION.md), chosen to
 * sound nothing alike: a call, a hoot, a wail, a whistle and two songs.
 */
export const SPECIES = {
  "barred-owl": "Barred owl",
  blackbird: "Blackbird",
  cardinal: "Cardinal",
  chickadee: "Chickadee",
  cuckoo: "Cuckoo",
  loon: "Loon",
} as const;

export type Species = keyof typeof SPECIES;

/** Every species with a recording. */
export const SPECIES_IDS: ReadonlyArray<Species> = Object.keys(SPECIES).filter(isSpecies);

/** A group's birdsong: every phone in the group plays the same species on a loop. */
export interface BirdsongCue {
  type: "birdsong";
  species: Species;
}

function isSpecies(value: unknown): value is Species {
  return typeof value === "string" && Object.hasOwn(SPECIES, value);
}

/** One species per group, all different while there are enough; past that, they repeat in a new order. */
export function assignBirdsongs(groupCount: number, rng: Rng): Array<BirdsongCue> {
  return deal(SPECIES_IDS, groupCount, rng).map((species) => ({ species, type: "birdsong" }));
}

export const BIRDSONG_COUNT = SPECIES_IDS.length;
