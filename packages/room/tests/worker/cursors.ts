import { z } from "zod";
import type { Feature } from "../../src/feature.ts";

/**
 * A feature whose emcee says whether participants see each other's `cursor`, to test sharing a
 * channel with them; their `mood` never is.
 */
export interface CursorsTypes {
  state: { shared: boolean };
  actions: { participant: never; emcee: { shared: boolean } };
  views: { participant: null; emcee: null; front: null };
  streams: { cursor: number; mood: number };
}

export const cursors: Feature<CursorsTypes> = {
  name: "cursors",
  initial: { shared: true },
  actions: { participant: z.never(), emcee: z.object({ shared: z.boolean() }) },
  reduce: (state, event) => ({
    state: event.type === "acted" && event.role === "emcee" ? event.action : state,
  }),
  views: { participant: () => null, emcee: () => null, front: () => null },
  streams: { cursor: z.number(), mood: z.number() },
  participantStreams: ({ shared }) => (shared ? ["cursor"] : []),
};
