import { Agent, callable, getCurrentAgent } from "agents";
import type { Connection, ConnectionContext } from "agents";
import { DemoRoom, routeDemoRoom } from "demo-shell/room";
import { COUNTER_AGENT, PARTICIPANT_QUERY } from "../shared/counter.ts";
import type { CounterApi, CounterMessage, CounterState, Participant } from "../shared/counter.ts";

export { DemoRoom };

const SEAT_TAG = "seat:";

/**
 * One counter per demo session. `setState` persists the value and broadcasts it
 * over WebSocket to every connected client, so all open tabs stay in sync.
 */
export class Counter extends Agent<Env, CounterState> implements CounterApi {
  override initialState: CounterState = { count: 0 };

  /**
   * Clients can push state over the WebSocket by default. The count only changes
   * through the callable methods below, so reject any client-sourced update.
   */
  override validateStateChange(next: CounterState, source: Connection | "server"): void {
    if (source !== "server") {
      throw new Error("Counter state is read-only for clients; call increment/reset.");
    }
    if (!Number.isSafeInteger(next.count)) {
      throw new Error(`Invalid count: ${String(next.count)}`);
    }
  }

  override getConnectionTags(_connection: Connection, ctx: ConnectionContext): Array<string> {
    const query = new URL(ctx.request.url).searchParams;
    const role = query.get("role");
    const seat = query.get("seat");
    return [
      ...(role === PARTICIPANT_QUERY.role ? [role] : []),
      ...(seat ? [`${SEAT_TAG}${seat}`] : []),
    ];
  }

  override onConnect(connection: Connection): void {
    const seat = seatOf(connection);
    if (seat !== undefined) {
      send(connection, { type: "counter.yours", taps: this.#taps(seat) });
    }
    this.#publishParticipants();
  }

  override onClose(): void {
    this.#publishParticipants();
  }

  /** Kept out of `state`, so the list only reaches the connections that show it. */
  #publishParticipants(): void {
    // A reconnect can briefly hold two sockets with the same id.
    const byId = new Map(
      [...this.getConnections(PARTICIPANT_QUERY.role)].map((c) => [c.id, tapsOf(c)]),
    );
    const participants: Array<Participant> = [...byId].map(([id, taps]) => ({ id, taps }));
    const message: CounterMessage = { type: "counter.participants", participants };
    this.broadcast(JSON.stringify(message), [...byId.keys()]);
  }

  /** Each seat's taps, in storage so a seat's count survives swaps, reloads and the agent sleeping. */
  #taps(seat: string): number {
    return this.ctx.storage.kv.get<number>(`${SEAT_TAG}${seat}`) ?? 0;
  }

  #setTaps(seat: string, taps: number): void {
    this.ctx.storage.kv.put(`${SEAT_TAG}${seat}`, taps);
    for (const connection of this.getConnections(`${SEAT_TAG}${seat}`)) {
      send(connection, { type: "counter.yours", taps });
    }
  }

  @callable()
  increment(): number {
    const { connection } = getCurrentAgent();
    const seat = connection && seatOf(connection);
    if (seat !== undefined) {
      this.#setTaps(seat, this.#taps(seat) + 1);
    }
    if (connection) {
      connection.setState({ taps: tapsOf(connection) + 1 });
      this.#publishParticipants();
    }
    return this.#set(this.state.count + 1);
  }

  @callable()
  reset(): number {
    for (const [key] of this.ctx.storage.kv.list({ prefix: SEAT_TAG })) {
      this.#setTaps(key.slice(SEAT_TAG.length), 0);
    }
    for (const connection of this.getConnections(PARTICIPANT_QUERY.role)) {
      connection.setState({ taps: 0 });
    }
    this.#publishParticipants();
    return this.#set(0);
  }

  #set(count: number): number {
    this.setState({ count });
    return count;
  }
}

function seatOf(connection: Connection): string | undefined {
  return connection.tags.find((tag) => tag.startsWith(SEAT_TAG))?.slice(SEAT_TAG.length);
}

/**
 * A connection's taps since it connected or the last reset, kept in its own state
 * (`{ taps }`), which survives the agent hibernating.
 */
function tapsOf(connection: Connection): number {
  const state: unknown = connection.state;
  return typeof state === "object" &&
    state !== null &&
    "taps" in state &&
    typeof state.taps === "number"
    ? state.taps
    : 0;
}

function send(connection: Connection, message: CounterMessage): void {
  connection.send(JSON.stringify(message));
}

/** `/agents/counter/:name[/...]`, the path `useAgent({ agent: "counter", name })` connects to. */
const COUNTER_ROUTE = new RegExp(`^/agents/${COUNTER_AGENT}/([^/]+)(?:/|$)`);

export default {
  async fetch(request, _env, ctx): Promise<Response> {
    // Same lookup as the SDK's routeAgentRequest, done by hand: that helper only finds
    // namespaces on `env`, and this Worker reaches its own Durable Object via ctx.exports.
    const match = COUNTER_ROUTE.exec(new URL(request.url).pathname);
    if (match?.[1] !== undefined) {
      const counter: DurableObjectStub<Counter> = ctx.exports.Counter.getByName(
        decodeURIComponent(match[1]),
      );
      return counter.fetch(request);
    }
    return (
      routeDemoRoom(request, ctx.exports.DemoRoom) ?? new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler;
