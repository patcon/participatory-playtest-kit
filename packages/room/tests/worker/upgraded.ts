import { z } from "zod";
import type { Feature } from "../../src/feature.ts";

export interface UpgradedState {
  kept: string;
  /** What the feature didn't have when `OLD_STATE` was saved. */
  added: number;
}

export interface UpgradedTypes {
  state: UpgradedState;
  actions: { participant: never; emcee: { added: number } };
  views: { participant: null; emcee: UpgradedState; front: null };
}

/** What a room saved before the feature had `added`, which its type can't say. */
export const OLD_STATE = z.custom<UpgradedState>().parse({ kept: "saved" });

/** A feature that has since gained a setting, for ../upgraded.test.ts. */
export const upgraded: Feature<UpgradedTypes> = {
  name: "upgraded",
  initial: { kept: "initial", added: 1 },
  actions: { participant: z.never(), emcee: z.object({ added: z.number() }) },
  reduce: (state, event) => ({
    state: event.type === "acted" ? { ...state, added: event.action.added } : state,
  }),
  views: { participant: () => null, emcee: (state) => state, front: () => null },
};
