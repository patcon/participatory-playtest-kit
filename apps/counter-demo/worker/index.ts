import { Agent, callable } from "agents";
import type { Connection, ConnectionContext } from "agents";
import { DemoRoom, routeDemoRoom } from "demo-shell/room";
import { COUNTER_AGENT, PARTICIPANT_QUERY } from "../shared/counter.ts";
import type { CounterApi, CounterState, ParticipantsMessage } from "../shared/counter.ts";

export { DemoRoom };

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
    const role = new URL(ctx.request.url).searchParams.get("role");
    return role === PARTICIPANT_QUERY.role ? [role] : [];
  }

  override onConnect(): void {
    this.#publishParticipants();
  }

  override onClose(): void {
    this.#publishParticipants();
  }

  /** Kept out of `state`, so taps don't carry the list to every connection. */
  #publishParticipants(): void {
    // A reconnect can briefly hold two sockets with the same id.
    const ids = [...new Set([...this.getConnections(PARTICIPANT_QUERY.role)].map((c) => c.id))];
    const message: ParticipantsMessage = { type: "counter.participants", ids };
    this.broadcast(JSON.stringify(message), ids);
  }

  @callable()
  increment(): number {
    return this.#set(this.state.count + 1);
  }

  @callable()
  reset(): number {
    return this.#set(0);
  }

  #set(count: number): number {
    this.setState({ count });
    return count;
  }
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
