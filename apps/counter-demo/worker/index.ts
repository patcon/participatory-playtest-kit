import { Agent, callable, getCurrentAgent } from "agents";
import type { Connection, ConnectionContext, WSMessage } from "agents";
import { DemoRoom, routeDemoRoom } from "demo-shell/room";
import { COUNTER_AGENT, PARTICIPANT_QUERY, PONG } from "../shared/counter.ts";
import type { CounterApi, CounterMessage, CounterState, Participant } from "../shared/counter.ts";

export { DemoRoom };

const SEAT_TAG = "seat:";
/** Storage for a seatless participant who left: its taps, kept until the next reset. */
const LEFT_KEY = "left:";
/** How long after a reset's ping a participant has to answer before it's dropped. */
const PONG_WINDOW_S = 3;

/** What the agent keeps on each participant connection. */
interface ConnectionState {
  /** Taps since it connected or the last reset. */
  taps: number;
  /** Pinged by a reset and not yet answered. */
  pinged: boolean;
}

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
    this.ctx.storage.kv.delete(`${LEFT_KEY}${connection.id}`);
    const seat = seatOf(connection);
    if (seat !== undefined) {
      send(connection, { type: "counter.yours", taps: this.#taps(seat) });
    }
    this.#publishParticipants();
  }

  /** A seatless participant leaving is kept, with its taps, unless a reset's ping found it gone. */
  override onClose(connection: Connection): void {
    const { taps, pinged } = stateOf(connection);
    if (
      connection.tags.includes(PARTICIPANT_QUERY.role) &&
      seatOf(connection) === undefined &&
      !pinged
    ) {
      this.ctx.storage.kv.put(`${LEFT_KEY}${connection.id}`, taps);
    }
    this.#publishParticipants();
  }

  override onMessage(connection: Connection, message: WSMessage): void {
    if (message === PONG) {
      connection.setState({ ...stateOf(connection), pinged: false });
    }
  }

  /**
   * Drops the participants that didn't answer the last reset's ping: connections the runtime
   * never saw close, which would otherwise stay listed. Live ones answered, so they stay.
   */
  sweep(): void {
    for (const connection of this.getConnections(PARTICIPANT_QUERY.role)) {
      if (stateOf(connection).pinged) {
        connection.close(1001, "no answer to ping");
      }
    }
    this.#publishParticipants();
  }

  /**
   * Kept out of `state`, so the list only reaches the connections that show it. A seated
   * participant is listed once under its seat, with the seat's taps, so a swap or reconnect
   * keeps its row and count; any other is listed by connection, with that connection's taps.
   * Those who left since the last reset follow, disconnected: seats no one holds, and seatless
   * connections that closed.
   */
  #publishParticipants(): void {
    const connections = [...this.getConnections(PARTICIPANT_QUERY.role)];
    // A reconnect can briefly hold two sockets with the same id or seat.
    const here = new Map(
      connections.map((c): [string, number] => {
        const seat = seatOf(c);
        return seat === undefined ? [c.id, stateOf(c).taps] : [seat, this.#taps(seat)];
      }),
    );
    const left = [
      ...[...this.ctx.storage.kv.list<number>({ prefix: SEAT_TAG })].map(
        ([key, taps]): [string, number] => [key.slice(SEAT_TAG.length), taps],
      ),
      ...[...this.ctx.storage.kv.list<number>({ prefix: LEFT_KEY })].map(
        ([key, taps]): [string, number] => [key.slice(LEFT_KEY.length), taps],
      ),
    ].filter(([id]) => !here.has(id));
    const participants: Array<Participant> = [
      ...[...here].map(([id, taps]) => ({ connected: true, id, taps })),
      ...left.map(([id, taps]) => ({ connected: false, id, taps })),
    ];
    const message: CounterMessage = { type: "counter.participants", participants };
    this.broadcast(
      JSON.stringify(message),
      connections.map((c) => c.id),
    );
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
      const state = stateOf(connection);
      connection.setState({ ...state, taps: state.taps + 1 });
      this.#publishParticipants();
    }
    return this.#set(this.state.count + 1);
  }

  @callable()
  reset(): number {
    // Held seats go back to 0; those who left are forgotten.
    for (const [key] of this.ctx.storage.kv.list({ prefix: SEAT_TAG })) {
      const seat = key.slice(SEAT_TAG.length);
      if ([...this.getConnections(key)].length > 0) {
        this.#setTaps(seat, 0);
      } else {
        this.ctx.storage.kv.delete(key);
      }
    }
    for (const [key] of this.ctx.storage.kv.list({ prefix: LEFT_KEY })) {
      this.ctx.storage.kv.delete(key);
    }
    for (const connection of this.getConnections(PARTICIPANT_QUERY.role)) {
      connection.setState({ taps: 0, pinged: true });
      send(connection, { type: "counter.ping" });
    }
    void this.schedule(PONG_WINDOW_S, "sweep");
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

/** A connection's state, as the agent keeps it; a new connection has none, so no taps and not pinged. */
function stateOf(connection: Connection): ConnectionState {
  const state: unknown = connection.state;
  if (typeof state !== "object" || state === null) {
    return { taps: 0, pinged: false };
  }
  return {
    taps: "taps" in state && typeof state.taps === "number" ? state.taps : 0,
    pinged: "pinged" in state && state.pinged === true,
  };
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
