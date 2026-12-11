import { useEffect, useState, useSyncExternalStore } from "react";

/** A store of sims that React can read and that can be closed, such as `SimCrowd`. */
export interface CrowdStore<T> {
  subscribe: (listener: () => void) => () => void;
  getState: () => T;
  dispose: () => void;
}

export interface OwnedCrowd<C, T> {
  crowd: C;
  state: T;
}

/** A crowd made by `create`, kept while the calling component is mounted, and its current state. */
export function useSimCrowd<T, C extends CrowdStore<T>>(
  create: () => C & CrowdStore<T>,
): OwnedCrowd<C, T> {
  const [crowd] = useState(create);
  useEffect(() => () => crowd.dispose(), [crowd]);
  const state = useSyncExternalStore(crowd.subscribe, crowd.getState);
  return { crowd, state };
}
