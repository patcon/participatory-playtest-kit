import { createTestServer } from "@cloudflare/test-server";
import { afterAll, afterEach, beforeAll } from "vite-plus/test";
import { ClientMessage, ServerMessage, decode, encode } from "../src/protocol.ts";
import type { ConnectQuery } from "../src/protocol.ts";

/**
 * Runs the fixture Worker in tests/worker (built by the package's test script)
 * with fresh storage per test. `url()` is the current base URL; it may change
 * after each reset.
 */
export function roomServer() {
  const server = createTestServer({
    root: import.meta.dirname,
    workers: [{ projectDir: "./worker" }],
  });
  let base: URL | undefined;
  beforeAll(async () => {
    base = (await server.listen()).url;
  });
  afterEach(async ({ task }) => {
    if (task.result?.state === "fail") {
      server.debug();
    }
    await server.reset();
    base = (await server.listen()).url;
  });
  afterAll(() => server.close());
  return {
    url: () => {
      if (!base) {
        throw new Error("server not listening");
      }
      return base;
    },
    /** Restart the room's Durable Object; its storage stays. */
    evict: (room: string, webSockets: "hibernate" | "close" = "hibernate") =>
      server.getWorker().evictDurableObject("DemoRoom", { name: room, webSockets }),
  };
}

export type Type = ServerMessage["type"];
export type Of<T extends Type> = Extract<ServerMessage, { type: T }>;

/** One raw WebSocket on a room, as the agents client would open it. */
export class RawDevice {
  readonly ws: WebSocket;
  readonly messages: Array<ServerMessage> = [];
  readonly opened: Promise<void>;
  readonly closed: Promise<CloseEvent>;

  constructor(base: URL, room: string, query: Partial<ConnectQuery> & { _pk?: string }) {
    const url = new URL(`/agents/demo-room/${room}`, base);
    url.protocol = "ws:";
    for (const [k, v] of Object.entries(query)) {
      url.searchParams.set(k, v);
    }
    this.ws = new WebSocket(url.href);
    this.ws.addEventListener("message", (e) => {
      const m = decode(ServerMessage, e.data);
      if (m) {
        this.messages.push(m);
      }
    });
    this.opened = new Promise((resolve) => {
      this.ws.addEventListener("open", () => resolve());
    });
    this.closed = new Promise((resolve) => {
      this.ws.addEventListener("close", resolve);
    });
  }

  of<T extends Type>(type: T): Array<Of<T>> {
    return this.messages.filter((m): m is Of<T> => m.type === type);
  }

  send(message: ClientMessage): void {
    this.ws.send(encode(ClientMessage, message));
  }

  /** Wait for the nth message of a type (1-based). */
  async nth<T extends Type>(type: T, n = 1): Promise<Of<T>> {
    await until(() => this.of(type).length >= n, `${n}x ${type}`);
    return this.of(type)[n - 1];
  }

  async close(code?: number): Promise<CloseEvent> {
    this.ws.close(code);
    return this.closed;
  }
}

export async function until(done: () => boolean, what = "condition", ms = 3000): Promise<void> {
  const start = Date.now();
  while (!done()) {
    if (Date.now() - start > ms) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await sleep(10);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
