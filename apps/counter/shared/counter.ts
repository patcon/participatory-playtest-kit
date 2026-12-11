/** State synced from the Counter agent to every connected client. */
export type CounterState = { count: number };

/** The Counter agent's client-callable surface, shared by the Worker and the UI. */
export interface CounterApi {
  readonly state: CounterState;
  increment(): number;
  decrement(): number;
  reset(): number;
}

export const COUNTER_AGENT = "counter";
export const COUNTER_INSTANCE = "global";
