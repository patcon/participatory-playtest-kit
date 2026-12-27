import { DurableObject } from "cloudflare:workers";
import { DurableObjectSqliteSyncWrapper, SQLiteSyncStorage, TLSocketRoom } from "@tldraw/sync-core";
import type { SessionStateSnapshot } from "@tldraw/sync-core";
import { createTLSchema } from "@tldraw/tlschema";
import type { TLRecord } from "@tldraw/tlschema";
import { TldrawQuery, canDraw } from "./feature.ts";

/** What each socket keeps so its session outlasts the room sleeping. No snapshot until it has connected. */
interface Attachment {
  storeId: string;
  snapshot: SessionStateSnapshot | null;
}

/** Only this class writes attachments. */
function attachmentOf(ws: WebSocket): Attachment {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return ws.deserializeAttachment() as Attachment;
}

function attach(ws: WebSocket, attachment: Attachment): void {
  ws.serializeAttachment(attachment);
}

/**
 * One session's canvas: tldraw's sync server over hibernating sockets, saving the drawing in this
 * object's SQLite. Adapted from tldraw's MIT-licensed sync-cloudflare template.
 */
export class TldrawRoom extends DurableObject {
  #room: TLSocketRoom<TLRecord> | undefined;
  /** Each session's current socket; a reconnect can briefly leave an old one open. */
  #sockets = new Map<string, WebSocket>();

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    // tldraw's client pings every 5 s; answering here lets the room sleep through them.
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'),
    );
  }

  override fetch(request: Request): Response {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const query = TldrawQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) {
      return new Response("Bad query", { status: 400 });
    }
    const { role, storeId } = query.data;
    // Before the new socket is accepted, so it isn't among those resumed.
    const room = this.#open();
    for (const old of this.ctx.getWebSockets()) {
      if (attachmentOf(old).storeId === storeId) {
        attach(old, { storeId, snapshot: null });
      }
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    attach(server, { storeId, snapshot: null });
    this.#sockets.set(storeId, server);
    room.handleSocketConnect({ sessionId: storeId, socket: server, isReadonly: !canDraw(role) });
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    this.#open().handleSocketMessage(attachmentOf(ws).storeId, message, ws);
  }

  override webSocketClose(ws: WebSocket): void {
    this.#end(ws);
  }

  override webSocketError(ws: WebSocket): void {
    this.#end(ws);
  }

  #end(ws: WebSocket): void {
    const { storeId, snapshot } = attachmentOf(ws);
    const room = this.#open();
    // Closing woke the room, so this session isn't in it: resume it, so its cursor goes from the others' screens.
    if (snapshot && !room.getSessionSnapshot(storeId)) {
      room.handleSocketResume({ sessionId: storeId, socket: ws, snapshot });
    }
    if (this.#sockets.get(storeId) === ws) {
      this.#sockets.delete(storeId);
    }
    room.handleSocketClose(storeId, ws);
  }

  /** The sync server, made on first use after the room wakes, with the sessions that slept through it. */
  #open(): TLSocketRoom<TLRecord> {
    if (this.#room) {
      return this.#room;
    }
    const room = new TLSocketRoom<TLRecord>({
      schema: createTLSchema(),
      storage: new SQLiteSyncStorage<TLRecord>({
        sql: new DurableObjectSqliteSyncWrapper(this.ctx.storage),
      }),
      // Pings are answered without the room, so it can't tell a quiet client from a gone one.
      clientTimeout: Infinity,
      onSessionSnapshot: (storeId, snapshot) => {
        const ws = this.#sockets.get(storeId);
        if (ws) {
          attach(ws, { storeId, snapshot });
        }
      },
    });
    this.#room = room;
    for (const ws of this.ctx.getWebSockets()) {
      const { storeId, snapshot } = attachmentOf(ws);
      if (snapshot) {
        room.handleSocketResume({ sessionId: storeId, socket: ws, snapshot });
        this.#sockets.set(storeId, ws);
      }
    }
    return room;
  }
}
