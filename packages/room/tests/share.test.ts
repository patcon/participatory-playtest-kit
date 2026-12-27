import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { connectRoom } from "../src/client.ts";
import type { RoomConnection } from "../src/client.ts";
import type { Role } from "../src/feature.ts";
import { parseServerMessage } from "../src/protocol.ts";
import { cursors } from "./worker/cursors.ts";
import type { CursorsTypes } from "./worker/cursors.ts";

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function until(done: () => boolean, what: string, ms = 5000): Promise<void> {
  const start = Date.now();
  while (!done()) {
    if (Date.now() - start > ms) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await sleep(20);
  }
}

async function screen<R extends Role>(uuid: string, role: R, pid?: string) {
  const room = connectRoom<CursorsTypes, R>({
    feature: cursors,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
  await until(() => room.getSnapshot().status === "open", `${role} open`);
  return room;
}

/** One channel's samples by pid, as a screen's stream store has them now. */
function read(room: RoomConnection<CursorsTypes, Role>, channel: "cursor" | "mood") {
  return Object.fromEntries(room.streams.getSnapshot().get(channel) ?? []);
}

test("participants read the channels shared with them, from when they connect, and no others", async () => {
  const uuid = crypto.randomUUID();
  const front = await screen(uuid, "front");
  const a = await screen(uuid, "participant", "a");
  a.samples({ cursor: 1, mood: 5 });
  await until(() => read(front, "mood").a === 5, "a's samples on the front");
  expect(read(front, "cursor")).toEqual({ a: 1 });

  const b = await screen(uuid, "participant", "b");
  await until(() => read(b, "cursor").a === 1, "a's cursor, sent before b came");
  b.samples({ cursor: 2, mood: 6 });
  await until(() => read(a, "cursor").b === 2, "b's cursor on a");
  await until(() => read(front, "mood").b === 6, "b's mood on the front");
  expect(read(a, "mood")).toEqual({});
  expect(read(b, "mood")).toEqual({});

  a.close();
  await until(() => !("a" in read(b, "cursor")), "a's cursor gone from b");
  b.close();
  front.close();
});

test("the emcee can stop sharing, which clears phones at once, and start again", async () => {
  const uuid = crypto.randomUUID();
  const emcee = await screen(uuid, "emcee");
  const [a, b] = [await screen(uuid, "participant", "a"), await screen(uuid, "participant", "b")];
  a.sample("cursor", 1);
  await until(() => read(b, "cursor").a === 1, "a's cursor on b");

  await emcee.act({ shared: false });
  await until(() => Object.keys(read(b, "cursor")).length === 0, "no cursors on b");
  a.sample("cursor", 2);
  await until(() => read(emcee, "cursor").a === 2, "a's move on the emcee");
  expect(read(b, "cursor")).toEqual({});

  await emcee.act({ shared: true });
  await until(() => read(b, "cursor").a === 2, "where a is now, on b");
  for (const room of [a, b, emcee]) {
    room.close();
  }
});

test("a participant asking for no streams, as sims do, gets none", async () => {
  const uuid = crypto.randomUUID();
  const a = await screen(uuid, "participant", "a");
  const b = await screen(uuid, "participant", "b");
  const types: Array<string | undefined> = [];
  const quiet = new WebSocket(
    `ws://${host}/agents/${cursors.name}/${uuid}?role=participant&pid=q&streams=none`,
  );
  quiet.addEventListener("message", (event) => types.push(parseServerMessage(event.data)?.type));
  await until(() => types.includes("room.view"), "its view");
  a.sample("cursor", 3);
  await until(() => read(b, "cursor").a === 3, "a's cursor on b");
  expect(types).not.toContain("room.stream");
  quiet.close();
  a.close();
  b.close();
});
