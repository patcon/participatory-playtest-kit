import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom } from "@workspace/room/client";
import { connectSims } from "@workspace/room/sims";
import type { RoomConnection } from "@workspace/room/client";
import { answerPing, parseServerMessage } from "@workspace/room";
import type { Role } from "@workspace/room";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { seatMap } from "../src/feature.ts";
import type { SeatMapTypes } from "../src/feature.ts";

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
): RoomConnection<SeatMapTypes, R> {
  return connectRoom<SeatMapTypes, R>({
    feature: seatMap,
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
    code: () => room.getSnapshot().view?.code,
    enter: (code: string) => room.act({ type: "enter", code }),
    poke: (poking: boolean) => room.sample("poke", poking),
    status: () => room.getSnapshot().status,
    pointers: () => Object.fromEntries(room.streams.getSnapshot().get("pointer") ?? []),
    close: room.close,
  };
}

test("entering a neighbour's code links the two on the front", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const [a, b, c] = ["a", "b", "c"].map((pid) => phone(uuid, pid));
  await until(() => [a, b, c].every((p) => p.code() !== undefined), "every phone's code");
  expect(new Set([a, b, c].map((p) => p.code())).size).toBe(3);

  await b.enter(a.code()!);
  await c.enter(b.code()!);
  await until(() => front.getSnapshot().view?.links.length === 2, "two links on the front");
  expect(front.getSnapshot().view?.links).toEqual([
    ["a", "b"],
    ["b", "c"],
  ]);
  await until(() => b.seen()?.links === 2, "b in two links");
  expect(b.seen()?.last).toEqual({ code: a.code(), outcome: "linked", n: 1 });

  await a.enter(b.code()!);
  await until(() => a.seen()?.last?.outcome === "already", "a told it's already linked");
  expect(front.getSnapshot().view?.links).toHaveLength(2);
  for (const each of [a, b, c]) {
    each.close();
  }
  front.close();
});

test("the emcee spreads the map out, a front says which way round, and the emcee sees it and turns it", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const emcee = screen(uuid, "emcee");
  const phones = ["a", "b", "c", "d"].map((pid) => phone(uuid, pid));
  await until(() => phones.every((p) => p.code() !== undefined), "every phone's code");
  for (const [i, each] of phones.entries()) {
    await each.enter(phones[(i + 1) % phones.length].code()!);
  }
  const seen = (room: typeof front | typeof emcee) => room.getSnapshot().view?.corners;
  await until(() => front.getSnapshot().view?.links.length === 4, "four links on the front");
  expect(seen(front)).toBeUndefined();

  await emcee.act({ type: "spread" });
  const found = () => front.getSnapshot().view?.found;
  await until(() => found() !== undefined, "corners for the front to place");
  await front.act({ type: "face", corners: found()! });
  await until(() => seen(emcee) !== undefined, "corners on the emcee's page");
  const [topLeft, topRight, bottomRight, bottomLeft] = seen(emcee)!;
  expect(new Set(seen(emcee))).toEqual(new Set(["a", "b", "c", "d"]));

  await emcee.act({ type: "turn" });
  await until(() => seen(front)?.[0] === bottomLeft, "the map turned on the front");
  expect(seen(front)).toEqual([bottomLeft, topLeft, topRight, bottomRight]);
  for (const each of [...phones, front, emcee]) {
    each.close();
  }
});

test("a front's pointer reaches phones while scrubbing, with their places, and not while mapping", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const emcee = screen(uuid, "emcee");
  const phones = ["a", "b", "c", "d"].map((pid) => phone(uuid, pid));
  await until(() => phones.every((p) => p.code() !== undefined), "every phone's code");
  for (const [i, each] of phones.entries()) {
    await each.enter(phones[(i + 1) % phones.length].code()!);
  }
  await emcee.act({ type: "spread" });
  const found = () => front.getSnapshot().view?.found;
  await until(() => found() !== undefined, "corners for the front to place");
  await front.act({ type: "face", corners: found()! });
  const atEmcee = () => emcee.streams.getSnapshot().get("pointer")?.get(front.id);
  const [a] = phones;

  front.sample("pointer", { x: 0.1, y: 0.1 });
  await until(() => atEmcee() !== undefined, "the pointer on the emcee's page");
  await sleep(150);
  expect(a.pointers()).toEqual({});

  await emcee.act({ type: "step", step: "scrubbing" });
  await until(() => a.seen()?.scrubbing?.place !== undefined, "a's place");
  await until(() => front.id in a.pointers(), "the pointer on a");
  front.sample("pointer", { x: 0.5, y: 0.5 });
  await until(
    () => JSON.stringify(a.pointers()[front.id]) === JSON.stringify({ x: 0.5, y: 0.5 }),
    "the pointer moved on a",
  );

  await emcee.act({ type: "step", step: "mapping" });
  await until(() => Object.keys(a.pointers()).length === 0, "no pointer on a");
  expect(a.seen()?.scrubbing).toBeUndefined();
  for (const each of [...phones, front, emcee]) {
    each.close();
  }
});

test("a poke shows on the front until it's let go, or its phone leaves", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const [a, b] = ["a", "b"].map((pid) => phone(uuid, pid));
  await until(() => [a, b].every((p) => p.code() !== undefined), "both phones' codes");
  const poking = (pid: string) => front.streams.getSnapshot().get("poke")?.get(pid) === true;

  a.poke(true);
  b.poke(true);
  await until(() => poking("a") && poking("b"), "both lit on the front");
  a.poke(false);
  await until(() => !poking("a"), "a let go");
  expect(poking("b")).toBe(true);
  b.close();
  await until(() => !poking("b"), "b gone");
  a.close();
  front.close();
});

test("a phone that reconnects keeps its code, greyed on the front while away", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const first = phone(uuid, "person");
  await until(() => first.code() !== undefined, "a code");
  const code = first.code();
  first.close();
  await until(
    () => front.getSnapshot().view?.nodes[0]?.present === false,
    "greyed on the front once gone",
  );

  const again = phone(uuid, "person");
  await until(() => again.code() !== undefined, "a code again");
  expect(again.code()).toBe(code);
  await until(() => front.getSnapshot().view?.nodes[0]?.present === true, "back on the front");
  again.close();
  front.close();
});

test("reset clears the map and drops the absent, keeping those here and their codes", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const [a, b, gone] = ["a", "b", "gone"].map((pid) => phone(uuid, pid));
  await until(() => emcee.getSnapshot().view?.nodes.length === 3, "three people");
  await until(() => b.code() !== undefined, "b's code");
  await a.enter(b.code()!);
  const kept = a.code();
  gone.close();
  await until(() => emcee.getSnapshot().view?.nodes.some((n) => !n.present) === true, "one gone");

  await emcee.act({ type: "reset" });
  await until(() => emcee.getSnapshot().view?.links.length === 0, "no links");
  await sleep(3500);
  expect(
    emcee.getSnapshot().view?.nodes.map(({ id, present, links }) => ({ id, present, links })),
  ).toEqual([
    { id: "a", present: true, links: 0 },
    { id: "b", present: true, links: 0 },
  ]);
  expect(a.code()).toBe(kept);
  expect(a.seen()?.last).toBeUndefined();
  expect(a.status()).toBe("open");
  a.close();
  b.close();
  emcee.close();
}, 10_000);

test("a participant can't reset, a code must be 4 digits, and the front can only arrange the map", async () => {
  const uuid = crypto.randomUUID();
  const stray = (role: Role, pid?: string) =>
    new AgentClient({
      agent: seatMap.name,
      name: uuid,
      host,
      protocol: "ws",
      query: pid === undefined ? { role } : { role, pid },
    });
  const person = stray("participant", "person");
  for (const type of ["reset", "spread", "turn"]) {
    await expect(person.call("act", [{ type }])).rejects.toThrow(/participant action/);
  }
  await expect(person.call("act", [{ type: "enter", code: "12a4" }])).rejects.toThrow(
    /participant action/,
  );
  const frontAsClient = stray("front");
  for (const action of [{ type: "enter", code: "1234" }, { type: "reset" }]) {
    await expect(frontAsClient.call("act", [action])).rejects.toThrow(/front action/);
  }
  person.close();
  frontAsClient.close();
});

test("a sim gets no views, only pings, and still gets a code and links", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const person = phone(uuid, "person");
  const frames: Array<string> = [];
  let open = false;
  const sim = connectSims(seatMap, uuid, { host, protocol: "ws" })("sim-1", {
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
  await until(() => open && person.code() !== undefined, "the sim and the person in");
  await sim.call("act", [{ type: "enter", code: person.code() }]);
  await until(() => person.seen()?.links === 1, "the person linked by the sim");
  expect(emcee.getSnapshot().view?.links).toEqual([["person", "sim-1"]]);

  await emcee.act({ type: "reset" });
  await sleep(3500);
  expect(open).toBe(true);
  expect(frames.filter((type) => type === "room.view")).toEqual([]);
  expect(frames).toContain("room.ping");
  sim.close();
  person.close();
  emcee.close();
}, 10_000);
