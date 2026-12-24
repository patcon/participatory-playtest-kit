import { z } from "zod";
import type { Feature, RoomContext } from "@workspace/room";

/**
 * A participant, by pid, how many times it has tapped +1 since the last reset, and whether it's
 * here now.
 */
export interface Participant {
  id: string;
  taps: number;
  connected: boolean;
}

/** The front's and the emcee's view: the total and everyone in it. */
export interface Tally {
  count: number;
  participants: Array<Participant>;
}

export interface CounterTypes {
  state: {
    count: number;
    /** Each participant's taps since the last reset, kept when it leaves until the next reset. */
    taps: Record<string, number>;
  };
  actions: {
    participant: { type: "increment" };
    emcee: { type: "reset" };
  };
  views: {
    participant: { taps: number };
    emcee: Tally;
    front: Tally;
  };
}

function tally(state: CounterTypes["state"], { present }: RoomContext): Tally {
  return {
    count: state.count,
    participants: Object.entries(state.taps).map(([id, taps]) => ({
      id,
      taps,
      connected: present.has(id),
    })),
  };
}

/** One shared count that every participant's +1 adds to, and that the emcee resets. */
export const counter: Feature<CounterTypes> = {
  name: "counter",
  initial: { count: 0, taps: {} },
  actions: {
    participant: z.object({ type: z.literal("increment") }),
    emcee: z.object({ type: z.literal("reset") }),
  },
  reduce(state, event, { present }) {
    switch (event.type) {
      case "joined":
        return {
          state: { ...state, taps: { ...state.taps, [event.id]: state.taps[event.id] ?? 0 } },
        };
      case "left":
      case "timer":
        return { state };
      case "pruned":
        return {
          state: {
            ...state,
            taps: Object.fromEntries(Object.entries(state.taps).filter(([id]) => present.has(id))),
          },
        };
      case "acted":
        if (event.role === "participant") {
          const taps = { ...state.taps, [event.from]: (state.taps[event.from] ?? 0) + 1 };
          return { state: { count: state.count + 1, taps } };
        }
        // Everyone goes back to 0, and the prune forgets those who left.
        return {
          state: {
            count: 0,
            taps: Object.fromEntries(Object.keys(state.taps).map((id) => [id, 0])),
          },
          prune: true,
        };
    }
  },
  views: {
    participant: (state, me) => ({ taps: state.taps[me] ?? 0 }),
    emcee: tally,
    front: tally,
  },
};
