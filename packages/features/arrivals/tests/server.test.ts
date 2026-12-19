import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom } from "@workspace/room/client";
import { connectSims } from "@workspace/room/sims";
import type { RoomConnection } from "@workspace/room/client";
import { answerPing, parseServerMessage } from "@workspace/room";
import type { Role } from "@workspace/room";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { arrivals } from "../src/feature.ts";
import type { ArrivalsTypes } from "../src/feature.ts";

// Runs tests/worker, the feature's room alone, built by the package's test script.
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

function screen<R extends Role>(
  uuid: string,
  role: R,
  pid?: string,
): RoomConnection<ArrivalsTypes, R> {
  return connectRoom<ArrivalsTypes, R>({
    feature: arrivals,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
}

function phone(uuid: string, pid: string) {
  const room = screen(uuid, "participant", pid);
  return {
    seen: () => room.getSnapshot().view,
    ready: () => room.act({ type: "ready" }),
    status: () => room.getSnapshot().status,
    close: room.close,
  };
}

test("the count follows arrivals, and the room moves on at the threshold", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const front = screen(uuid, "front");
  const phones = ["a", "b", "c"].map((pid) => phone(uuid, pid));
  await until(() => emcee.getSnapshot().view?.connected === 3, "3 phones connected");
  expect(emcee.getSnapshot().view?.count).toBe(0);

  await phones[0].ready();
  await phones[1].ready();
  await until(() => front.getSnapshot().view?.count === 2, "the front sees 2 ready");
  await emcee.act({ type: "source", source: "connected" });
  await until(() => front.getSnapshot().view?.count === 3, "the front sees 3 connected");
  phones[2].close();
  await until(() => front.getSnapshot().view?.count === 2, "2 once one leaves");

  await emcee.act({ type: "threshold", threshold: 3 });
  phones.push(phone(uuid, "d"));
  await until(() => phones[0].seen()?.phase === "activity", "the phones move on");
  expect(phones[0].seen()).toMatchObject({ count: 3, threshold: 3, finales: 1 });
  expect(front.getSnapshot().view).toMatchObject({ phase: "activity", finales: 1 });
  for (const each of phones) {
    each.close();
  }
  front.close();
  emcee.close();
});

test("a phone that reconnects with its pid still counts as ready", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const first = phone(uuid, "person");
  await first.ready();
  await until(() => emcee.getSnapshot().view?.count === 1, "counted ready");
  first.close();
  await until(() => emcee.getSnapshot().view?.count === 0, "uncounted once gone");

  const again = phone(uuid, "person");
  await until(() => emcee.getSnapshot().view?.count === 1, "counted again without a tap");
  expect(emcee.getSnapshot().view).toMatchObject({ connected: 1, ready: 1 });
  await until(() => again.seen()?.count === 1, "the phone sees itself counted");
  again.close();
  emcee.close();
});

test("reset goes back to arriving and keeps the phones in the room", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const person = phone(uuid, "person");
  await person.ready();
  await emcee.act({ type: "phase", phase: "activity" });
  await until(() => person.seen()?.phase === "activity", "on the activity");

  await emcee.act({ type: "reset" });
  await until(() => person.seen()?.phase === "arriving", "back on arriving");
  await sleep(3500);
  expect(person.status()).toBe("open");
  expect(emcee.getSnapshot().view).toMatchObject({ connected: 1, ready: 1, count: 1 });
  expect(person.seen()?.count).toBe(1);
  person.close();
  emcee.close();
}, 10_000);

test("a participant can't reset, and the front can't act at all", async () => {
  const uuid = crypto.randomUUID();
  const stray = (role: Role, pid?: string) =>
    new AgentClient({
      agent: arrivals.name,
      name: uuid,
      host,
      protocol: "ws",
      query: pid === undefined ? { role } : { role, pid },
    });
  const person = stray("participant", "person");
  await person.call("act", [{ type: "ready" }]);
  const front = screen(uuid, "front");
  await until(() => front.getSnapshot().view?.count === 1, "the front sees 1");
  await expect(person.call("act", [{ type: "reset" }])).rejects.toThrow(/participant action/);
  const frontAsClient = stray("front");
  await expect(frontAsClient.call("act", [{ type: "ready" }])).rejects.toThrow(/can't act/);
  await expect(frontAsClient.call("act", [{ type: "reset" }])).rejects.toThrow(/can't act/);
  expect(front.getSnapshot().view?.count).toBe(1);
  person.close();
  frontAsClient.close();
  front.close();
});

test("a sim gets no views, only pings, and still counts and stays", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const frames: Array<string> = [];
  let open = false;
  const sim = connectSims(arrivals, uuid, { host, protocol: "ws" })("sim", {
    onOpen: () => {
      open = true;
    },
    onClose: () => {
      open = false;
    },
    onMessage: (data, reply) => {
      frames.push(String(parseServerMessage(data)?.type));
      answerPing(data, reply);
    },
  });
  await until(() => open, "the sim open");
  await sim.call("act", [{ type: "ready" }]);
  await until(() => emcee.getSnapshot().view?.count === 1, "the sim counted");

  await emcee.act({ type: "reset" });
  await sleep(3500);
  expect(open).toBe(true);
  expect(emcee.getSnapshot().view).toMatchObject({ connected: 1, ready: 1, count: 1 });
  expect(frames.filter((type) => type === "room.view")).toEqual([]);
  expect(frames).toContain("room.ping");
  sim.close();
  emcee.close();
}, 10_000);
