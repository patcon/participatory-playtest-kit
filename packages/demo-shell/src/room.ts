import { Agent } from "agents";
import type { Connection, ConnectionContext, WSMessage } from "agents";
import type { Assignment, FormFactor, Theme } from "./machine.ts";
import {
  ClientMessage,
  ConnectQuery,
  DEMO_ROOM_AGENT,
  ServerMessage,
  decode,
  encode,
} from "./protocol.ts";
import type { Peer } from "./protocol.ts";

interface ConnectionState {
  formFactor: FormFactor;
}

/**
 * The session room behind `/:uuid/demo`: one per demo uuid. Live sockets are the
 * source of truth for presence; the room owns the role assignment. See the
 * package README, "What the room must do".
 *
 * Kept in `ctx.storage.kv` so it survives the object sleeping between events;
 * instance fields do not (tests/sleep.test.ts).
 */
export class DemoRoom extends Agent {
  get #assignment(): Assignment {
    return this.ctx.storage.kv.get<Assignment>("assignment") ?? "normal";
  }

  set #assignment(assignment: Assignment) {
    this.ctx.storage.kv.put("assignment", assignment);
  }

  /** One theme for the whole session, so every device looks the same. */
  get #theme(): Theme {
    return this.ctx.storage.kv.get<Theme>("theme") ?? "light";
  }

  set #theme(theme: Theme) {
    this.ctx.storage.kv.put("theme", theme);
  }

  /** Devices speak only `demo.*`; skip the agents identity/state frames. */
  override shouldSendProtocolMessages(): boolean {
    return false;
  }

  override onConnect(connection: Connection<ConnectionState>, ctx: ConnectionContext): void {
    const query = ConnectQuery.safeParse(Object.fromEntries(new URL(ctx.request.url).searchParams));
    if (!query.success) {
      // Never close with 1008 or 4000-4999: the agents client treats those as final.
      console.error("demo-room: untracked connection, bad query", ctx.request.url);
      return;
    }
    const peer: Peer = { id: connection.id, formFactor: query.data.ff };
    connection.setState({ formFactor: peer.formFactor });

    if (peer.formFactor === "phone" && this.ctx.storage.kv.get("phoneSeen") === undefined) {
      // The first phone of a session starts as participant.
      this.ctx.storage.kv.put("phoneSeen", true);
      this.#assignment = "normal";
      this.#broadcast({ type: "demo.assigned", assignment: "normal" }, peer.id);
    }
    connection.send(
      encode(ServerMessage, {
        type: "demo.roster",
        self: peer.id,
        assignment: this.#assignment,
        theme: this.#theme,
        peers: this.#peers().filter((p) => p.id !== peer.id),
      }),
    );
    this.#broadcast({ type: "demo.joined", peer }, peer.id);
  }

  override onClose(connection: Connection<ConnectionState>): void {
    // Answer the close frame; workerd leaves the handshake to us, and until then
    // the device sees no close event.
    if (connection.readyState !== WebSocket.READY_STATE_CLOSED) {
      connection.close();
    }
    const formFactor = connection.state?.formFactor;
    if (formFactor === undefined) {
      return;
    }
    // The agents client reuses its connection id across reconnects, so a replaced
    // socket can close after its successor opened. That id is still here.
    if (this.#peers().some((p) => p.id === connection.id)) {
      return;
    }
    this.#broadcast({ type: "demo.left", peer: { id: connection.id, formFactor } }, connection.id);
  }

  override onMessage(connection: Connection<ConnectionState>, raw: WSMessage): void {
    if (connection.state?.formFactor === undefined) {
      return;
    }
    const message = decode(ClientMessage, raw);
    if (message?.type === "demo.assign") {
      this.#assignment = message.assignment;
      // Echoed to the sender too: with concurrent swaps, or a swap buffered while
      // the sender was offline (its roster then carries the old value), every
      // device still ends on the value the room stored last.
      this.#broadcast({ type: "demo.assigned", assignment: message.assignment });
    }
    if (message?.type === "demo.theme") {
      this.#theme = message.theme;
      // Echoed to the sender too, for the same reason as the assignment.
      this.#broadcast({ type: "demo.themed", theme: message.theme });
    }
  }

  /** Open sockets that passed the connect query. */
  *#live(): Generator<{ connection: Connection; formFactor: FormFactor }> {
    for (const connection of this.getConnections<ConnectionState>()) {
      if (connection.state && connection.readyState === WebSocket.READY_STATE_OPEN) {
        yield { connection, formFactor: connection.state.formFactor };
      }
    }
  }

  /** One entry per connection id. */
  #peers(): Array<Peer> {
    const peers = new Map<string, Peer>();
    for (const { connection, formFactor } of this.#live()) {
      peers.set(connection.id, { id: connection.id, formFactor });
    }
    return [...peers.values()];
  }

  #broadcast(message: ServerMessage, except?: string): void {
    const raw = encode(ServerMessage, message);
    for (const { connection } of this.#live()) {
      if (connection.id !== except) {
        connection.send(raw);
      }
    }
  }
}

/** `/agents/demo-room/:uuid[/...]`, the path the demo client connects to. */
const ROUTE = new RegExp(`^/agents/${DEMO_ROOM_AGENT}/([^/]+)(?:/|$)`);

/**
 * Forward a demo socket request to its room, or return null when the path isn't
 * a demo room. The Worker passes its own namespace, e.g. `ctx.exports.DemoRoom`.
 */
export function routeDemoRoom(
  request: Request,
  rooms: DurableObjectNamespace<DemoRoom>,
): Promise<Response> | null {
  const match = ROUTE.exec(new URL(request.url).pathname);
  if (match?.[1] === undefined) {
    return null;
  }
  return rooms.getByName(decodeURIComponent(match[1])).fetch(request);
}
