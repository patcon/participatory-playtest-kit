import { z } from "zod";
import type { Feature } from "../../src/feature.ts";

/**
 * A feature whose emcee and front send their own `pointer`, to test host streams: participants read it
 * while the emcee says so, and `seen`, who has sent a `level`, must never count a host. `saved` is whose
 * latest samples `reduce` read, each as its channel and sender.
 */
export interface PointersTypes {
  state: { shared: boolean; saved: Array<string> };
  actions: { participant: never; emcee: { shared: boolean } };
  views: { participant: null; emcee: { saved: Array<string> }; front: null };
  streams: { level: number };
  hostStreams: { pointer: number | null };
  derived: { seen: Array<string> };
}

export const pointers: Feature<PointersTypes> = {
  name: "pointers",
  initial: { shared: true, saved: [] },
  actions: { participant: z.never(), emcee: z.object({ shared: z.boolean() }) },
  reduce: (state, event, { latest }) => ({
    state:
      event.type === "acted" && event.role === "emcee"
        ? {
            shared: event.action.shared,
            saved: Object.entries(latest).flatMap(([channel, byPid]) =>
              [...(byPid?.keys() ?? [])].map((sender) => `${channel} ${sender}`),
            ),
          }
        : state,
  }),
  views: { participant: () => null, emcee: ({ saved }) => ({ saved }), front: () => null },
  streams: { level: z.number() },
  hostStreams: { pointer: z.number().nullable() },
  derive: {
    seen: {
      from: ["level"],
      windowMs: 1000,
      everyMs: 0,
      run: (history) => {
        const senders = [...(history.level?.keys() ?? [])];
        return new Map(senders.map((pid) => [pid, senders]));
      },
    },
  },
  participantStreams: ({ shared }) => (shared ? ["pointer"] : []),
};
