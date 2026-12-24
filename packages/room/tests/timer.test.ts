import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { connectRoom } from "../src/client.ts";
import type { Role } from "../src/feature.ts";
import { snaps } from "./worker/snaps.ts";
import type { SnapsTypes } from "./worker/snaps.ts";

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
  const room = connectRoom<SnapsTypes, R>({
    feature: snaps,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
  await until(() => room.getSnapshot().status === "open", `${role} open`);
  return room;
}

test("a feature's timer goes off when it asked, with the samples as they are then", async () => {
  const uuid = crypto.randomUUID();
  const emcee = await screen(uuid, "emcee");
  const [a, b] = [await screen(uuid, "participant", "a"), await screen(uuid, "participant", "b")];
  const saved = () => emcee.getSnapshot().view?.saved ?? [];
  a.sample("level", 1);
  b.sample("level", 2);
  await emcee.act({ inMs: 400 });
  a.sample("level", 3);
  await sleep(150);
  expect(saved()).toEqual([]);
  await until(() => saved().length === 1, "the timer");
  expect(saved()).toEqual([{ a: 3, b: 2 }]);
  await sleep(500);
  expect(saved()).toHaveLength(1);
  for (const room of [a, b, emcee]) {
    room.close();
  }
});

test("a feature can move its timer, and call it off", async () => {
  const emcee = await screen(crypto.randomUUID(), "emcee");
  const saved = () => emcee.getSnapshot().view?.saved ?? [];
  await emcee.act({ inMs: 200 });
  await emcee.act({ inMs: 600 });
  await sleep(350);
  expect(saved()).toHaveLength(0);
  await until(() => saved().length === 1, "the moved timer");
  await emcee.act({ inMs: 200 });
  await emcee.act({ inMs: null });
  await sleep(400);
  expect(saved()).toHaveLength(1);
  emcee.close();
});
