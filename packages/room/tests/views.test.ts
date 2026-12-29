import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { connectRoom, roomSocket } from "../src/client.ts";
import type { Role } from "../src/feature.ts";
import { parseServerMessage } from "../src/protocol.ts";
import { pointers } from "./worker/pointers.ts";
import type { PointersTypes } from "./worker/pointers.ts";

// Runs tests/worker, built by the package's test script.
const server = createTestServer({
  root: import.meta.dirname,
  workers: [{ projectDir: "./worker" }],
});
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

async function until(done: () => boolean, what: string, ms = 5000): Promise<void> {
  const start = Date.now();
  while (!done()) {
    if (Date.now() - start > ms) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }
}

/** A screen's socket and every view the room has sent it, once the first is here. */
async function watch(session: string, role: Role, id: string) {
  const socket = roomSocket({ feature: pointers, session, id, host, protocol: "ws" }, { role });
  const views: Array<unknown> = [];
  socket.addEventListener("message", (event: MessageEvent) => {
    const message = parseServerMessage(event.data);
    if (message?.type === "room.view") {
      views.push(message.view);
    }
  });
  await until(() => views.length > 0, `${id}'s first view`);
  return { socket, views };
}

test("a screen gets a view only when it differs from the one it has", async () => {
  const session = crypto.randomUUID();
  const phone = await watch(session, "participant", "phone");
  const emcee = await watch(session, "emcee", "emcee");
  const others = [
    await watch(session, "participant", "b"),
    await watch(session, "participant", "c"),
  ];

  const runner = connectRoom<PointersTypes, "emcee">({
    feature: pointers,
    session,
    role: "emcee",
    host,
    protocol: "ws",
  });
  await until(() => runner.getSnapshot().status === "open", "the second emcee");
  const a = connectRoom<PointersTypes, "participant">({
    feature: pointers,
    session,
    role: "participant",
    pid: "a",
    host,
    protocol: "ws",
  });
  a.sample("level", 1);
  await until(
    () => runner.streams.getSnapshot().get("level")?.get("a") === 1,
    "a's level in the room",
  );
  await runner.act({ shared: true });
  await until(() => emcee.views.length > 1, "the emcee's changed view");

  expect(emcee.views).toEqual([{ saved: [] }, { saved: ["level a"] }]);
  expect(phone.views).toEqual([null]);
  for (const { socket } of [phone, emcee, ...others]) {
    socket.close();
  }
  runner.close();
  a.close();
});

test("a screen that reconnects under its old id gets its view again, though nothing changed", async () => {
  const session = crypto.randomUUID();
  const old = await watch(session, "emcee", "same");
  const again = await watch(session, "emcee", "same");
  expect(again.views).toEqual([{ saved: [] }]);
  old.socket.close();
  again.socket.close();
});
