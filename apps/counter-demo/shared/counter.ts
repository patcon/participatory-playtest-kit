import { z } from "zod";
import type { Feature, RoomContext } from "room";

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

/**
 * The demo's two participants (`/:uuid/demo`): the session's person, and the emcee taking part
 * from their preview. Each is a pid, so its count follows a swap between devices.
 */
export const DEMO_PIDS = { person: "person", emcee: "emcee" } as const;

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
      case "left": {
        // One the room dropped was gone before the last reset, so it isn't listed as leaving since.
        if (!event.dropped) {
          return { state };
        }
        const { [event.id]: _, ...taps } = state.taps;
        return { state: { ...state, taps } };
      }
      case "acted":
        if (event.role === "participant") {
          const taps = { ...state.taps, [event.from]: (state.taps[event.from] ?? 0) + 1 };
          return { state: { count: state.count + 1, taps } };
        }
        // Those here go back to 0, those who left are forgotten, and anyone the runtime never saw
        // close is found by the recheck.
        return {
          state: { count: 0, taps: Object.fromEntries([...present].map((id) => [id, 0])) },
          recheck: true,
        };
    }
  },
  views: {
    participant: (state, me) => ({ taps: state.taps[me] ?? 0 }),
    emcee: tally,
    front: tally,
  },
};
