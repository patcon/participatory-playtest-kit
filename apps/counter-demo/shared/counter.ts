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

/** Sent to every non-participant connection whenever the participant connections change. */
export type ParticipantsMessage = { type: "counter.participants"; ids: Array<string> };

/** The ids in a `ParticipantsMessage`, or undefined for any other message. */
export function parseParticipants(data: unknown): Array<string> | undefined {
  if (typeof data !== "string") {
    return undefined;
  }
  const message: unknown = JSON.parse(data);
  if (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === ("counter.participants" satisfies ParticipantsMessage["type"]) &&
    "ids" in message &&
    Array.isArray(message.ids)
  ) {
    return message.ids.filter((id): id is string => typeof id === "string");
  }
  return undefined;
}
