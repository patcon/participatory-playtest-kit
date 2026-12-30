import { touchSims } from "@workspace/valence-canvas/simulation";
import { LEVELS, valenceWatchParty } from "../feature.ts";

/** The session's sims: the valence canvas's, touching this room's canvas, each lifting its finger now and then. */
export const useTouchSims = touchSims(valenceWatchParty.name, {
  feature: valenceWatchParty,
  levels: LEVELS,
});
