/** State synced from the Counter agent to every connected client. */
export type CounterState = { count: number };

/** The Counter agent's client-callable surface, shared by the Worker and the UI. */
export interface CounterApi {
  readonly state: CounterState;
  increment(): number;
  reset(): number;
}

export const COUNTER_AGENT = "counter";

/** The query a participant's connection carries, so the agent can list participants. */
export const PARTICIPANT_QUERY = { role: "participant" };

/**
 * The session's person: /participate on either device of a demo connects with this seat,
 * so their tally follows a swap. Sims carry no seat.
 */
export const PERSON_QUERY = { ...PARTICIPANT_QUERY, seat: "person" };

/** Messages the agent sends besides state. */
export type CounterMessage =
  /** To every non-participant connection whenever the participant connections change. */
  | { type: "counter.participants"; ids: Array<string> }
  /** To a seat's connections on connect and whenever its tally changes. */
  | { type: "counter.yours"; taps: number };

/** A `CounterMessage`, or undefined for any other message. */
export function parseCounterMessage(data: unknown): CounterMessage | undefined {
  if (typeof data !== "string") {
    return undefined;
  }
  const message: unknown = JSON.parse(data);
  if (typeof message !== "object" || message === null || !("type" in message)) {
    return undefined;
  }
  if (message.type === "counter.participants" && "ids" in message && Array.isArray(message.ids)) {
    return {
      type: message.type,
      ids: message.ids.filter((id): id is string => typeof id === "string"),
    };
  }
  if (message.type === "counter.yours" && "taps" in message && typeof message.taps === "number") {
    return { type: message.type, taps: message.taps };
  }
  return undefined;
}
