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
  /** The current run's sim events, so a stopped run's late socket events are ignored. */
  #events: SimEvents | undefined;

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
    const events = this.#runEvents();
    this.#events = events;
    this.#add(size, events, { running: true, ids: [], open: 0, actions: 0 });
  }

  /**
   * Makes the running crowd `size` sims, keeping those already in: new ones join, or the newest
   * leave. Starts a crowd that isn't running.
   */
  resize(size: number): void {
    const events = this.#events;
    if (events === undefined) {
      this.start(size);
      return;
    }
    const extra = this.#sims.length - size;
    if (extra > 0) {
      for (const sim of this.#sims.splice(size)) {
        sim.dispose();
      }
      this.#set({ ...this.#state, ids: this.#state.ids.slice(0, size) });
    } else {
      this.#add(-extra, events);
    }
  }

  /** Takes every sim out. Totals stay readable until the next start. */
  stop(): void {
    this.#events = undefined;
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

  #runEvents(): SimEvents {
    const bump = (key: "open" | "actions", by: number) => () => {
      if (this.#events === events) {
        this.#set({ ...this.#state, [key]: this.#state[key] + by });
      }
    };
    const events: SimEvents = {
      opened: bump("open", 1),
      closed: bump("open", -1),
      acted: bump("actions", 1),
    };
    return events;
  }

  #add(count: number, events: SimEvents, from: CrowdState = this.#state): void {
    const ids = Array.from({ length: count }, () => this.#newId());
    this.#set({ ...from, ids: [...from.ids, ...ids] });
    this.#sims.push(...ids.map((id) => this.#build(id, events)));
  }

  #set(state: CrowdState): void {
    this.#state = state;
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
