import { z } from "zod";
import type { Feature } from "@workspace/room";

/** A phone's valence, from −1 to +1, or null when it can't tell (a lifted finger, a lost reading). */
export type Valence = number | null;

/**
 * Valence is a stream only: no state, actions or views of its own. A view is null, sent so a
 * screen knows the room is open.
 */
export interface ValenceTypes {
  state: Record<string, never>;
  actions: { participant: never; emcee: never };
  views: { participant: null; emcee: null; front: null };
  streams: { valence: Valence };
}

/** Each phone's valence, live, to the emcee and the front. */
export const valence: Feature<ValenceTypes> = {
  name: "valence",
  initial: {},
  actions: { participant: z.never(), emcee: z.never() },
  reduce: (state) => ({ state }),
  views: { participant: () => null, emcee: () => null, front: () => null },
  streams: { valence: z.number().min(-1).max(1).nullable() },
};
