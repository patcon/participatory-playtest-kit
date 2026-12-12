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
 * so their count follows a swap. Sims carry no seat.
 */
export const PERSON_QUERY = { ...PARTICIPANT_QUERY, seat: "person" };

/** A participant connection, and how many times it has tapped +1 since it connected or the last reset. */
export interface Participant {
  id: string;
  taps: number;
}

/** Messages the agent sends besides state. */
export type CounterMessage =
  /** To every non-participant connection whenever a participant connects, leaves or taps. */
  | { type: "counter.participants"; participants: Array<Participant> }
  /** To a seat's connections on connect and whenever its count changes. */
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
  if (
    message.type === "counter.participants" &&
    "participants" in message &&
    Array.isArray(message.participants)
  ) {
    return { type: message.type, participants: message.participants.filter(isParticipant) };
  }
  if (message.type === "counter.yours" && "taps" in message && typeof message.taps === "number") {
    return { type: message.type, taps: message.taps };
  }
  return undefined;
}

function isParticipant(value: unknown): value is Participant {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "taps" in value &&
    typeof value.taps === "number"
  );
}
