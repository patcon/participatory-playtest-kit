import { newSimId } from "./simIds.ts";

/** One simulated participant, as the crowd sees it: something to close. */
export interface Sim {
  dispose: () => void;
}

/** What a sim reports back, so the crowd can count. */
export interface SimEvents {
  opened: () => void;
  closed: () => void;
  acted: () => void;
}

export type BuildSim = (id: string, events: SimEvents) => Sim;

export interface CrowdState {
  running: boolean;
  /** The running sims' connection ids. */
  ids: ReadonlyArray<string>;
  /** Sims whose socket is open now. */
  open: number;
  /** Actions sent since the last start. */
  actions: number;
}

const STOPPED: CrowdState = { running: false, ids: [], open: 0, actions: 0 };

/**
 * Every simulated participant on a page, as a store React can read (`subscribe`, `getState`).
 * `build` connects a sim and starts it acting; what it does is up to `build`.
 */
export class SimCrowd {
  #build: BuildSim;
  #newId: () => string;
  #listeners = new Set<() => void>();
  #sims: Array<Sim> = [];
  #state: CrowdState = STOPPED;
  /** The current run, so a stopped run's late socket events are ignored. */
  #run: object | undefined;

  constructor(build: BuildSim, newId: () => string = newSimId) {
    this.#build = build;
    this.#newId = newId;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  getState = (): CrowdState => this.#state;

  /** Brings `size` sims in, replacing any already running. */
  start(size: number): void {
    this.stop();
    const run = {};
    this.#run = run;
    const ids = Array.from({ length: size }, () => this.#newId());
    this.#set({ running: true, ids, open: 0, actions: 0 });
    const bump = (key: "open" | "actions", by: number) => () => {
      if (this.#run === run) {
        this.#set({ ...this.#state, [key]: this.#state[key] + by });
      }
    };
    const events: SimEvents = {
      opened: bump("open", 1),
      closed: bump("open", -1),
      acted: bump("actions", 1),
    };
    this.#sims = ids.map((id) => this.#build(id, events));
  }

  /** Takes every sim out. Totals stay readable until the next start. */
  stop(): void {
    this.#run = undefined;
    for (const sim of this.#sims.splice(0)) {
      sim.dispose();
    }
    if (this.#state.running) {
      this.#set({ ...this.#state, running: false, ids: [], open: 0 });
    }
  }

  dispose(): void {
    this.stop();
  }

  #set(state: CrowdState): void {
    this.#state = state;
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
