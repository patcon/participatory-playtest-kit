import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { connectRoom } from "../src/client.ts";
import type { RoomConnection } from "../src/client.ts";
import type { Feature, Role } from "../src/feature.ts";
import { parseServerMessage } from "../src/protocol.ts";
import type { StreamMessage } from "../src/protocol.ts";
import { EVERY_MS, WINDOW_MS, levels } from "./worker/levels.ts";
import type { LevelsTypes } from "./worker/levels.ts";

// Runs tests/worker, the levels room alone, built by the package's test script.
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

function screen<R extends Role>(uuid: string, role: R, pid?: string) {
  return connectRoom<LevelsTypes, R>({
    feature: levels,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
}

/** A participant whose socket is open, so each level it sends goes out, not only its latest. */
async function phone(uuid: string, pid: string) {
  const room = screen(uuid, "participant", pid);
  await until(() => room.getSnapshot().status === "open", `${pid} open`);
  return room;
}

/** One channel's values by pid, as a screen's stream store has them now. */
function read(room: RoomConnection<LevelsTypes, Role>, channel: "level" | "mean" | "recent") {
  return Object.fromEntries(room.streams.getSnapshot().get(channel) ?? []);
}

/** A bare front socket, keeping every stream frame it gets and when. */
function rawFront(uuid: string) {
  const socket = new WebSocket(`ws://${host}/agents/${levels.name}/${uuid}?role=front`);
  const frames: Array<StreamMessage & { received: number }> = [];
  socket.addEventListener("message", (event) => {
    const message = parseServerMessage(event.data);
    if (message?.type === "room.stream") {
      frames.push({ ...message, received: performance.now() });
    }
  });
  return { frames, close: () => socket.close() };
}

test("a derived channel is computed from each participant's samples, for the emcee and the front only", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const emcee = screen(uuid, "emcee");
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  for (const level of [1, 2, 3]) {
    a.sample("level", level);
  }
  b.sample("level", 10);
  for (const room of [front, emcee]) {
    await until(() => read(room, "mean").a === 2 && read(room, "mean").b === 10, "both means");
    expect(read(room, "recent")).toEqual({ a: 3, b: 1 });
  }
  // Participants get no one's values, derived or sampled.
  expect(a.streams.getSnapshot().size).toBe(0);
  for (const room of [a, b, front, emcee]) {
    room.close();
  }
});

test("a derived channel runs at most every everyMs while samples stream in", async () => {
  const uuid = crypto.randomUUID();
  const watcher = rawFront(uuid);
  const a = await phone(uuid, "a");
  for (let level = 1; level <= 60; level += 1) {
    a.sample("level", level);
    await sleep(20);
  }
  await until(() => watcher.frames.at(-1)?.samples.level?.a === 60, "the last level");
  await sleep(EVERY_MS + 100);
  const runs = watcher.frames.filter((frame) => frame.samples.mean !== undefined);
  const batches = watcher.frames.filter((frame) => frame.samples.level !== undefined);
  // About 1.2 s of samples: a batch every 50 ms, and a run every 200 ms at most.
  expect(runs.length).toBeGreaterThanOrEqual(4);
  expect(batches.length).toBeGreaterThan(runs.length * 2);
  for (const [before, after] of runs.slice(1).map((run, i) => [runs[i], run])) {
    // Arrival can be a few ms off when each run went out.
    expect(after.received - before.received).toBeGreaterThan(EVERY_MS - 20);
  }
  a.close();
  watcher.close();
});

test("a sample that comes before a channel is due is read once it is, though nothing moves after", async () => {
  const uuid = crypto.randomUUID();
  const watcher = rawFront(uuid);
  const a = await phone(uuid, "a");
  a.sample("level", 1);
  await until(() => watcher.frames.some((frame) => frame.samples.mean?.a === 1), "a's first mean");
  a.sample("level", 3);
  await until(() => watcher.frames.some((frame) => frame.samples.level?.a === 3), "the 3 itself");
  // The batch with the 3 came too soon after the last run to run again.
  expect(watcher.frames.at(-1)?.samples.mean).toBeUndefined();
  await until(() => watcher.frames.at(-1)?.samples.mean?.a === 2, "the mean of 1 and 3");
  a.close();
  watcher.close();
});

test("a run reads the window, and the sample before it, which held until the window opened", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const a = await phone(uuid, "a");
  for (const level of [1, 2, 3]) {
    a.sample("level", level);
  }
  await until(() => read(front, "mean").a === 2, "the mean of 1, 2 and 3");
  await sleep(WINDOW_MS + 100);
  a.sample("level", 10);
  // 1 and 2 are out of the window; 3 held until it opened.
  await until(() => read(front, "mean").a === 6.5, "the mean of 3 and 10");
  a.close();
  front.close();
});

test("a value that goes for a participant still here is cleared, on that channel only", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const watcher = rawFront(uuid);
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  a.sample("level", 1);
  await until(() => read(front, "recent").a === 1, "a's one recent level");
  // b keeps batches going out, so the room runs while a holds still.
  for (let i = 0; read(front, "recent").a !== undefined; i += 1) {
    if (i * 50 > WINDOW_MS + 1000) {
      throw new Error("timed out waiting for a's recent count to go");
    }
    b.sample("level", i);
    await sleep(50);
  }
  expect(watcher.frames.some((frame) => frame.cleared?.recent?.includes("a"))).toBe(true);
  expect(watcher.frames.some((frame) => frame.cleared?.mean?.includes("a"))).toBe(false);
  expect(read(front, "mean").a).toBe(1);
  for (const room of [a, b, front, watcher]) {
    room.close();
  }
});

test("a screen that connects gets the derived values with the whole set", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  for (const level of [1, 2, 3]) {
    a.sample("level", level);
  }
  b.sample("level", 4);
  await until(() => Object.keys(read(emcee, "mean")).length === 2, "both means");
  const late = rawFront(uuid);
  await until(() => late.frames.length > 0, "the late front's first frame");
  expect(late.frames[0]).toMatchObject({
    type: "room.stream",
    samples: { level: { a: 3, b: 4 }, mean: { a: 2, b: 4 }, recent: { a: 3, b: 1 } },
    left: [],
  });
  for (const room of [a, b, emcee, late]) {
    room.close();
  }
});

test("a participant who leaves drops out of the derived channels, and comes back with no history", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  for (const level of [1, 2, 3]) {
    a.sample("level", level);
  }
  b.sample("level", -1);
  await until(() => Object.keys(read(front, "mean")).length === 2, "both means");
  a.close();
  await until(() => !("a" in read(front, "mean")), "a gone from the mean");
  expect(read(front, "mean")).toEqual({ b: -1 });
  expect(read(front, "recent")).toEqual({ b: 1 });
  // Its 3 would hold until the next level if the room had kept its history.
  const back = await phone(uuid, "a");
  back.sample("level", 5);
  await until(() => read(front, "mean").a !== undefined, "a back in the mean");
  expect(read(front, "mean")).toEqual({ a: 5, b: -1 });
  for (const room of [back, b, front]) {
    room.close();
  }
});

test("a room that sleeps starts again from each participant's last sample, then fresh ones", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  for (const level of [1, 2, 3]) {
    a.sample("level", level);
  }
  b.sample("level", 4);
  await until(() => read(front, "mean").a === 2 && read(front, "mean").b === 4, "both means");
  await server.getWorker().evictDurableObject("Levels", { name: uuid, webSockets: "hibernate" });
  a.sample("level", 7);
  // History was in memory: a's 1 and 2 are gone, its 3 kept on its connection. b held still.
  await until(() => read(front, "mean").a === 5, "a's mean of 3 and 7");
  expect(read(front, "mean")).toEqual({ a: 5, b: 4 });
  for (const room of [a, b, front]) {
    room.close();
  }
});

type Deriving<D> = Omit<LevelsTypes, "derived"> & { derived: D };
const run = () => new Map<string, number>();

test("the types refuse a derived channel named as a stream", () => {
  const apart: Feature<Deriving<{ total: number }>>["derive"] = {
    total: { from: ["level"], windowMs: 1, everyMs: 1, run },
  };
  const clash: Feature<Deriving<{ level: number }>>["derive"] = {
    // @ts-expect-error -- `level` is a stream channel.
    level: { from: ["level"], windowMs: 1, everyMs: 1, run },
  };
  expect([apart, clash]).toHaveLength(2);
});
