import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import type { Role } from "@workspace/room";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { valenceStatements } from "../src/feature.ts";
import type { ValenceStatementsTypes } from "../src/feature.ts";
import { opinionCrowd } from "../src/simulation/index.ts";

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

type Screen<R extends Role> = RoomConnection<ValenceStatementsTypes, R>;

async function screen<R extends Role>(uuid: string, role: R, pid?: string): Promise<Screen<R>> {
  const room = connectRoom<ValenceStatementsTypes, R>({
    feature: valenceStatements,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
  await until(() => room.getSnapshot().status === "open", `${role} open`);
  return room;
}

/** An emcee with statements "One" and "Two", the front, and two phones, `a` and `b`, all seen. */
async function room() {
  const uuid = crypto.randomUUID();
  const [emcee, front] = [await screen(uuid, "emcee"), await screen(uuid, "front")];
  const a = await screen(uuid, "participant", "a");
  const b = await screen(uuid, "participant", "b");
  await emcee.act({ type: "add", id: "1", text: " One ", before: null });
  await emcee.act({ type: "add", id: "2", text: "Two", before: null });
  a.sample("valence", 0.5);
  b.sample("valence", -0.5);
  const valences = () => emcee.streams.getSnapshot().get("valence");
  await until(() => valences()?.size === 2, "both phones");
  return {
    uuid,
    emcee,
    front,
    a,
    b,
    valences,
    /** What's saved for the first statement. */
    saved: () => emcee.getSnapshot().view?.items[0]?.saved ?? null,
    close: () => {
      for (const open of [emcee, front, a, b]) {
        open.close();
      }
    },
  };
}

test("a capture saves everyone's valence, and the front goes on to the next statement", async () => {
  const { emcee, front, saved, close } = await room();
  await until(() => front.getSnapshot().view?.text === "One", "the front shows One");
  await emcee.act({ type: "capture", delayS: 0 });
  await until(() => front.getSnapshot().view?.text === "Two", "the front shows Two");
  expect(front.getSnapshot().view?.captures).toBe(1);
  await until(() => saved() !== null, "the emcee sees it saved");
  expect(saved()?.responses).toEqual({ a: 0.5, b: -0.5 });
  close();
});

test("a capture after a countdown saves the valences as they are at zero, by the room's own clock", async () => {
  const { emcee, front, a, b, valences, saved, close } = await room();
  await emcee.act({ type: "capture", delayS: 1 });
  await until(() => front.getSnapshot().view?.captureMs !== null, "the front counts down");
  expect(front.getSnapshot().view?.captureMs).toBeGreaterThan(0);
  expect(front.getSnapshot().view?.captureMs).toBeLessThanOrEqual(1000);
  a.sample("valence", 1);
  b.close();
  await until(() => valences()?.get("a") === 1 && !valences()?.has("b"), "a moves and b leaves");
  expect(saved()).toBeNull();
  await until(() => saved() !== null, "the capture");
  expect(saved()?.responses).toEqual({ a: 1 });
  await until(() => front.getSnapshot().view?.text === "Two", "the front shows Two");
  expect(front.getSnapshot().view).toMatchObject({ captureMs: null, captures: 1 });
  close();
});

test("a countdown the emcee cancels saves nothing", async () => {
  const { emcee, front, saved, close } = await room();
  await emcee.act({ type: "capture", delayS: 0.4 });
  await until(() => front.getSnapshot().view?.captureMs !== null, "the front counts down");
  await emcee.act({ type: "cancel" });
  await sleep(700);
  expect(saved()).toBeNull();
  expect(front.getSnapshot().view).toMatchObject({ text: "One", captureMs: null, captures: 0 });
  close();
});

test("a front that joins later gets the statement and what's been saved", async () => {
  const { uuid, emcee, close } = await room();
  await emcee.act({ type: "capture", delayS: 0 });
  const late = await screen(uuid, "front");
  expect(late.getSnapshot().view).toMatchObject({ text: "Two", captureMs: null, captures: 1 });
  late.close();
  close();
});

test("sims join as phones and answer each statement for themselves", async () => {
  const { uuid, emcee, a, b, close } = await room();
  a.close();
  b.close();
  const sims = opinionCrowd(uuid, { host, protocol: "ws" });
  sims.start(20);
  const values = () =>
    [...(emcee.streams.getSnapshot().get("valence")?.values() ?? [])].flatMap((v) =>
      typeof v === "number" ? [v] : [],
    );
  const split = () => values().some((v) => v > 0.3) && values().some((v) => v < -0.3);
  const joined = () => emcee.streams.getSnapshot().get("valence")?.size === 20;
  await until(() => joined() && split(), "everyone, with answers on both sides", 12_000);
  await emcee.act({ type: "capture", delayS: 0 });
  const before = emcee.getSnapshot().view?.items[0]?.saved?.responses ?? {};
  expect(Object.keys(before)).toHaveLength(20);
  const changed = () => {
    const now = emcee.streams.getSnapshot().get("valence");
    return Object.entries(before).filter(
      ([id, v]) => Math.abs((v ?? 0) - Number(now?.get(id))) > 0.5,
    );
  };
  await until(() => changed().length >= 5, "other answers to the next statement", 10_000);
  sims.crowd.stop();
  close();
}, 30_000);
