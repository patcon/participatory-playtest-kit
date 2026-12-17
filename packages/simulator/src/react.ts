import { useSyncExternalStore } from "react";
import type { SessionValues } from "./sessionValues.ts";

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

/**
 * Like `useState`, but the value is `values`' for `key` (a session uuid), so it outlives the
 * component: a pane shown again after another tab gets back what was set.
 */
export function useSessionValue<T extends NonNullable<unknown>>(
  values: SessionValues<T>,
  key: string,
): [T, (value: T) => void] {
  const value = useSyncExternalStore(values.subscribe, () => values.get(key));
  return [value, (next) => values.set(key, next)];
}
