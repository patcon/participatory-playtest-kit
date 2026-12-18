import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import { parseServerMessage, sampleFrame } from "@workspace/room";
import type { Role, StreamMessage } from "@workspace/room";
import { connectSims, streamCrowd } from "@workspace/room/sims";
import { isSimId } from "@workspace/simulator";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { DEFAULT_SETTINGS, valence } from "../src/feature.ts";
import type { ValenceSettings, ValenceTypes } from "../src/feature.ts";
import { sharedExperience, valenceCrowd } from "../src/simulation/index.ts";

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
): RoomConnection<ValenceTypes, R> {
  return connectRoom<ValenceTypes, R>({
    feature: valence,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
}

/** A screen's valences by pid, as its stream store has them now. */
function valences(room: RoomConnection<ValenceTypes, Role>) {
  return Object.fromEntries(room.streams.getSnapshot().get("valence") ?? []);
}

/** A screen's activities by pid, as its stream store has them now. */
function activities(room: RoomConnection<ValenceTypes, Role>) {
  return Object.fromEntries(room.streams.getSnapshot().get("activity") ?? []);
}

/** A bare front socket, keeping every stream frame it gets. */
function rawFront(uuid: string) {
  const socket = new WebSocket(`ws://${host}/agents/${valence.name}/${uuid}?role=front`);
  const frames: Array<StreamMessage> = [];
  socket.addEventListener("message", (event) => {
    const message = parseServerMessage(event.data);
    if (message?.type === "room.stream") {
      frames.push(message);
    }
  });
  return { frames, close: () => socket.close() };
}

test("the front sees each phone's valence, a lifted finger's null too", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const phone = screen(uuid, "participant", "a");
  phone.sample("valence", 0.5);
  await until(() => valences(front).a === 0.5, "the front sees 0.5");
  phone.sample("valence", null);
  await until(() => valences(front).a === null, "the front sees null");
  // Participants get no one's samples, their own included.
  expect(phone.streams.getSnapshot().size).toBe(0);
  phone.close();
  front.close();
});

test("the front and the emcee see what each phone's holder is doing", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const emcee = screen(uuid, "emcee");
  const phone = screen(uuid, "participant", "a");
  phone.sample("activity", "arrived");
  await until(() => activities(front).a === "arrived", "the front sees arrived");
  phone.sample("activity", "active");
  phone.sample("valence", 0.4);
  phone.sample("activity", "idle");
  for (const room of [front, emcee]) {
    await until(() => activities(room).a === "idle", "idle");
    expect(valences(room)).toEqual({ a: 0.4 });
  }
  phone.close();
  front.close();
  emcee.close();
});

test("a front that connects later gets every phone's current valence at once", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const [a, b] = ["a", "b"].map((pid) => screen(uuid, "participant", pid));
  a.sample("valence", -0.25);
  b.sample("valence", 1);
  await until(() => Object.keys(valences(emcee)).length === 2, "both phones");
  // Nothing more is sent: a phone held still says nothing.
  const late = rawFront(uuid);
  await until(() => late.frames.length > 0, "the late front's first frame");
  expect(late.frames[0]).toEqual({
    type: "room.stream",
    samples: { valence: { a: -0.25, b: 1 } },
    left: [],
  });
  for (const room of [a, b, emcee, late]) {
    room.close();
  }
});

test("a sample its channel's schema refuses is dropped, as is any from the front", async () => {
  const uuid = crypto.randomUUID();
  const watcher = rawFront(uuid);
  const phone = new WebSocket(`ws://${host}/agents/${valence.name}/${uuid}?role=participant&pid=a`);
  const front = new WebSocket(`ws://${host}/agents/${valence.name}/${uuid}?role=front&pid=f`);
  await until(
    () => phone.readyState === WebSocket.OPEN && front.readyState === WebSocket.OPEN,
    "both open",
  );
  phone.send(sampleFrame("valence", 2));
  phone.send(sampleFrame("valence", "high"));
  phone.send(sampleFrame("arousal", 0.5));
  phone.send("not a frame");
  front.send(sampleFrame("valence", 0.75));
  phone.send(sampleFrame("activity", "asleep"));
  phone.send(sampleFrame("valence", 0.1));
  await until(() => watcher.frames.some((f) => f.samples.valence?.a === 0.1), "the valid one");
  const seen = watcher.frames.flatMap((f) => Object.entries(f.samples));
  expect(seen).toEqual([["valence", { a: 0.1 }]]);
  phone.close();
  front.close();
  watcher.close();
});

test("a phone that leaves is in the next batch's left, and gone from the front", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const watcher = rawFront(uuid);
  const [a, b] = ["a", "b"].map((pid) => screen(uuid, "participant", pid));
  a.sample("valence", 0.3);
  b.sample("valence", -0.3);
  await until(() => Object.keys(valences(front)).length === 2, "both phones");
  a.close();
  await until(() => watcher.frames.some((f) => f.left.includes("a")), "a in left");
  await until(() => !("a" in valences(front)), "a gone from the front");
  expect(valences(front)).toEqual({ b: -0.3 });
  b.close();
  front.close();
  watcher.close();
});

test("changes go out in batches, not a frame per sample", async () => {
  const uuid = crypto.randomUUID();
  const watcher = rawFront(uuid);
  const phones = ["a", "b", "c"].map((pid) => screen(uuid, "participant", pid));
  await until(() => phones.every((p) => p.getSnapshot().status === "open"), "phones open");
  await until(() => watcher.frames.length === 1, "the front's first, empty, frame");
  for (let i = 1; i <= 20; i += 1) {
    for (const phone of phones) {
      phone.sample("valence", i / 20);
    }
  }
  await until(() => watcher.frames.at(-1)?.samples.valence?.c === 1, "every phone's last sample");
  await sleep(200);
  const batches = watcher.frames.slice(1);
  // 60 samples arrive within a few ms of each other: one batch, or two across a boundary.
  expect(batches.length).toBeLessThanOrEqual(2);
  expect(batches.at(-1)?.samples).toEqual({ valence: { a: 1, b: 1, c: 1 } });
  for (const phone of phones) {
    phone.close();
  }
  watcher.close();
});

test("sims' samples reach the front as phones, and go when the sims stop", async () => {
  const uuid = crypto.randomUUID();
  const front = screen(uuid, "front");
  const crowd = streamCrowd({
    connect: connectSims(valence, uuid, { host, protocol: "ws" }),
    policy: sharedExperience(1),
    seed: 1,
  });
  crowd.start(5);
  await until(() => Object.keys(valences(front)).length === 5, "5 phones");
  expect(Object.keys(valences(front)).every(isSimId)).toBe(true);
  crowd.stop();
  await until(() => Object.keys(valences(front)).length === 0, "no phones");
  front.close();
});

test("sims send their valence at the emcee's resolution, as phones do", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  await emcee.act({ type: "configure", settings: { ...DEFAULT_SETTINGS, levels: 3 } });
  const watcher = rawFront(uuid);
  const sims = valenceCrowd(uuid, { host, protocol: "ws" });
  sims.start(10, { momentGapMs: 1000 });
  const seen = () => watcher.frames.flatMap((frame) => Object.values(frame.samples.valence ?? {}));
  await until(() => seen().filter((v) => v !== null).length >= 10, "10 valences", 10_000);
  sims.crowd.stop();
  expect(seen().every((v) => v === null || v === -1 || v === 0 || v === 1)).toBe(true);
  watcher.close();
  emcee.close();
});

const AGREE: ValenceSettings = {
  axisLabels: { negative: "disagree", neutral: "pass", positive: "agree" },
  detection: "touch",
  levels: 21,
  tintWhenIdle: true,
};

test("the emcee's settings reach every phone, and the front its axis labels", async () => {
  const uuid = crypto.randomUUID();
  const emcee = screen(uuid, "emcee");
  const phone = screen(uuid, "participant", "a");
  const front = screen(uuid, "front");
  // Until the emcee sets them, each phone picks its own detection and the axis has no words.
  await until(() => phone.getSnapshot().view !== undefined, "the phone's first view");
  expect(phone.getSnapshot().view).toEqual({
    axisLabels: null,
    detection: null,
    levels: 201,
    tintWhenIdle: true,
  });
  await emcee.act({ type: "configure", settings: AGREE });
  await until(() => phone.getSnapshot().view?.detection === "touch", "the phone sees touch");
  expect(phone.getSnapshot().view).toEqual(AGREE);
  await until(() => front.getSnapshot().view?.axisLabels !== null, "the front sees labels");
  expect(front.getSnapshot().view).toEqual({ axisLabels: AGREE.axisLabels });
  expect(emcee.getSnapshot().view).toEqual(AGREE);
  // A phone that joins later gets them at once.
  const late = screen(uuid, "participant", "b");
  await until(() => late.getSnapshot().view !== undefined, "the late phone's first view");
  expect(late.getSnapshot().view).toEqual(AGREE);
  // Back to each phone's own pick, and no tint when idle.
  await emcee.act({
    type: "configure",
    settings: { ...AGREE, detection: null, tintWhenIdle: false },
  });
  await until(() => phone.getSnapshot().view?.detection === null, "the phone picks again");
  expect(phone.getSnapshot().view?.tintWhenIdle).toBe(false);
  for (const room of [emcee, phone, front, late]) {
    room.close();
  }
});

test("a phone can't configure, and the emcee's junk settings are refused", async () => {
  const uuid = crypto.randomUUID();
  // Untyped clients, as a stray page could be: the room checks each action against the role.
  const stray = (role: Role, pid?: string) =>
    new AgentClient({
      agent: valence.name,
      name: uuid,
      host,
      protocol: "ws",
      query: pid === undefined ? { role } : { role, pid },
    });
  const phone = stray("participant", "a");
  await expect(phone.call("act", [{ type: "configure", settings: AGREE }])).rejects.toThrow(
    /participant action/,
  );
  const emcee = stray("emcee");
  for (const settings of [
    { ...AGREE, detection: "shake" },
    { ...AGREE, axisLabels: { negative: "", positive: "agree" } },
    { ...AGREE, tintWhenIdle: "yes" },
    { ...AGREE, levels: 1 },
    { axisLabels: null },
    "touch",
  ]) {
    await expect(emcee.call("act", [{ type: "configure", settings }])).rejects.toThrow(
      /emcee action/,
    );
  }
  const front = screen(uuid, "front");
  await until(() => front.getSnapshot().view !== undefined, "the front's first view");
  expect(front.getSnapshot().view).toEqual({ axisLabels: null });
  phone.close();
  emcee.close();
  front.close();
});
