/** Each `name`'s crowds and how to dispose of them, kept on the page so a module run again finds them. */
type Registry = Map<string, { crowds: Map<string, unknown>; dispose: (crowd: unknown) => void }>;

declare global {
  /** The page's crowds by call site, for `crowdsByKey`. */
  var simulatorCrowds: Registry | undefined;
}

function registry(): Registry {
  globalThis.simulatorCrowds ??= new Map();
  return globalThis.simulatorCrowds;
}

/**
 * One crowd per key, such as a session uuid, made by `create` on first use and kept for the life
 * of the page. Closing the page closes its sockets. `name` names the call site: when its module runs
 * again, as a hot reload does, the crowds the last run made are disposed of, so no sims run on that
 * the pane can no longer see or stop; the pane shows none running, for a start on the new code.
 */
export function crowdsByKey<C>(
  name: string,
  create: (key: string) => C,
  dispose: (crowd: C) => void,
): (key: string) => C {
  const previous = registry().get(name);
  if (previous) {
    for (const crowd of previous.crowds.values()) {
      previous.dispose(crowd);
    }
  }
  const crowds = new Map<string, C>();
  // Only this call's `dispose` ever sees `crowds`' values, which are all `C`s.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  registry().set(name, { crowds, dispose: dispose as (crowd: unknown) => void });
  return (key) => {
    let crowd = crowds.get(key);
    if (crowd === undefined) {
      crowd = create(key);
      crowds.set(key, crowd);
    }
    return crowd;
  };
}
