import { useSyncExternalStore } from "react";

/** A store React can read, such as `SimCrowd`. */
export interface CrowdStore<T> {
  subscribe: (listener: () => void) => () => void;
  getState: () => T;
}

/**
 * A crowd's current state. The component only reads it: unmounting doesn't stop the crowd,
 * so sims keep running while their pane is hidden, until someone stops them.
 */
export function useCrowd<T>(crowd: CrowdStore<T>): T {
  return useSyncExternalStore(crowd.subscribe, crowd.getState);
}
