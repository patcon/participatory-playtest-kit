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
 * A demo seat: who a participant's screen is in the demo (`/:uuid/demo`), the session's person or
 * the emcee taking part from their preview. It belongs to the role, not a device, so either of the
 * demo's devices holds it and its count follows a swap; the two never share a count. Outside the
 * demo a tab has a seat of its own instead, and sims carry none.
 */
export type DemoSeat = "person" | "emcee";

/** The query a seated participant's screen connects with. */
export type SeatQuery = { role: string; seat: string };

/** The query a participant's screen in a demo seat connects with. */
export function demoSeatQuery(seat: DemoSeat): SeatQuery {
  return { ...PARTICIPANT_QUERY, seat };
}

/**
 * A participant, by seat if it has one and by connection otherwise, how many times it has tapped
 * +1 since the last reset (a seatless connection: since it connected), and whether it's here now.
 */
export interface Participant {
  id: string;
  taps: number;
  connected: boolean;
}

/** Messages the agent sends besides state. */
export type CounterMessage =
  /** To every non-participant connection whenever a participant connects, leaves or taps. */
  | { type: "counter.participants"; participants: Array<Participant> }
  /** To a seat's connections on connect and whenever its count changes. */
  | { type: "counter.yours"; taps: number }
  /** To every participant on reset. One that doesn't answer with `PONG` soon after is dropped. */
  | { type: "counter.ping" };

/** A participant's answer to `counter.ping`. */
export const PONG = JSON.stringify({ type: "counter.pong" });

/** Answers `data` with `PONG` through `send` if it's a ping, so a participant isn't dropped on reset. */
export function answerPing(data: unknown, send: (message: string) => void): void {
  if (parseCounterMessage(data)?.type === "counter.ping") {
    send(PONG);
  }
}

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
  if (message.type === "counter.ping") {
    return { type: message.type };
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
    typeof value.taps === "number" &&
    "connected" in value &&
    typeof value.connected === "boolean"
  );
}
