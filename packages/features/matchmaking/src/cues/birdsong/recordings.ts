import barredOwl from "./recordings/barred-owl.mp3?url";
import blackbird from "./recordings/blackbird.mp3?url";
import cardinal from "./recordings/cardinal.mp3?url";
import chickadee from "./recordings/chickadee.mp3?url";
import cuckoo from "./recordings/cuckoo.mp3?url";
import loon from "./recordings/loon.mp3?url";
import type { Species } from "./birdsongCue.ts";

/**
 * Where each species' recording is served from. Imported as assets, so any app that shows the
 * screens bundles them, with no public folder of its own. Kept apart from `birdsongCue.ts`, which
 * the Worker imports.
 */
export const RECORDINGS: Record<Species, string> = {
  "barred-owl": barredOwl,
  blackbird,
  cardinal,
  chickadee,
  cuckoo,
  loon,
};
