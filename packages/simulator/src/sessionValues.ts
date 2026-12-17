/**
 * One value per key, such as a session uuid, starting at `initial` and kept for the life of the
 * page. A Simulator pane keeps its plan here, so it survives the pane unmounting when another tab
 * is shown.
 */
export class SessionValues<T extends NonNullable<unknown>> {
  readonly #initial: T;
  readonly #values = new Map<string, T>();
  readonly #listeners = new Set<() => void>();

  constructor(initial: T) {
    this.#initial = initial;
  }

  get = (key: string): T => this.#values.get(key) ?? this.#initial;

  set = (key: string, value: T): void => {
    this.#values.set(key, value);
    for (const listener of this.#listeners) {
      listener();
    }
  };

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
}
