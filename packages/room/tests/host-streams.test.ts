import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { connectRoom, roomSocket } from "../src/client.ts";
import type { RoomConnection } from "../src/client.ts";
import type { Feature, Role } from "../src/feature.ts";
import { parseServerMessage, sampleFrame } from "../src/protocol.ts";
import type { SampleMessage } from "../src/protocol.ts";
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

async function screen<R extends Role>(uuid: string, role: R, pid?: string, id?: string) {
  const room = connectRoom<PointersTypes, R>({
    feature: pointers,
    session: uuid,
    role,
    pid,
    id,
    host,
    protocol: "ws",
  });
  await until(() => room.getSnapshot().status === "open", `${role} open`);
  return room;
}

type AnyScreen = Pick<RoomConnection<PointersTypes, Role>, "streams">;

/** One channel's samples by sender, as a screen's stream store has them now. */
function read(room: AnyScreen, channel: "pointer" | "level" | "seen") {
  return Object.fromEntries(room.streams.getSnapshot().get(channel) ?? []);
}

test("the emcee's and the front's samples reach every screen by connection id, and go when it closes", async () => {
  const uuid = crypto.randomUUID();
  const [front, other] = [await screen(uuid, "front"), await screen(uuid, "front")];
  const emcee = await screen(uuid, "emcee");
  const a = await screen(uuid, "participant", "a");
  front.sample("pointer", 1);
  other.sample("pointer", 2);
  emcee.sample("pointer", null);
  const all = { [front.id]: 1, [other.id]: 2, [emcee.id]: null };
  const everyone = [front, other, emcee, a];
  await until(
    () => everyone.every((room) => Object.keys(read(room, "pointer")).length === 3),
    "all three pointers on every screen",
  );
  expect(everyone.map((room) => read(room, "pointer"))).toEqual([all, all, all, all]);

  const late = await screen(uuid, "participant", "late");
  await until(
    () => Object.keys(read(late, "pointer")).length === 3,
    "the pointers on a late phone",
  );

  other.close();
  await until(() => !(other.id in read(a, "pointer")), "the closed front's pointer gone from a");
  expect(read(a, "pointer")).toEqual({ [front.id]: 1, [emcee.id]: null });
  for (const room of [front, emcee, a, late]) {
    room.close();
  }
});

test("participants get host samples only while their channel is shared", async () => {
  const uuid = crypto.randomUUID();
  const front = await screen(uuid, "front");
  const emcee = await screen(uuid, "emcee");
  const a = await screen(uuid, "participant", "a");
  await emcee.act({ shared: false });
  front.sample("pointer", 1);
  await until(() => read(emcee, "pointer")[front.id] === 1, "the pointer on the emcee");
  await sleep(150);
  expect(read(a, "pointer")).toEqual({});
  await emcee.act({ shared: true });
  await until(() => read(a, "pointer")[front.id] === 1, "the pointer on a once shared");
  for (const room of [front, emcee, a]) {
    room.close();
  }
});

test("a screen that reconnects before its old socket closes keeps its value", async () => {
  const uuid = crypto.randomUUID();
  const emcee = await screen(uuid, "emcee");
  const old = await screen(uuid, "front", undefined, "same");
  old.sample("pointer", 1);
  await until(() => read(emcee, "pointer").same === 1, "the first socket's pointer");
  const again = await screen(uuid, "front", undefined, "same");
  again.sample("pointer", 2);
  await until(() => read(emcee, "pointer").same === 2, "the second socket's pointer");
  old.close();
  await sleep(300);
  expect(read(emcee, "pointer")).toEqual({ same: 2 });
  again.close();
  await until(() => !("same" in read(emcee, "pointer")), "the pointer gone with the last socket");
  emcee.close();
});

test("neither side can send on the other's channels", async () => {
  const uuid = crypto.randomUUID();
  const emcee = await screen(uuid, "emcee");
  const stray = async (role: Role, samples: SampleMessage["samples"]) => {
    const socket = roomSocket(
      { feature: pointers, session: uuid, id: `stray-${role}`, host, protocol: "ws" },
      { role },
    );
    let ready = false;
    socket.addEventListener("message", (event: MessageEvent) => {
      ready ||= parseServerMessage(event.data)?.type === "room.view";
    });
    await until(() => ready, `the stray ${role}`);
    socket.send(sampleFrame(samples));
    return socket;
  };
  const strays = [await stray("participant", { pointer: 9 }), await stray("front", { level: 9 })];
  const a = await screen(uuid, "participant", "a");
  a.sample("level", 1);
  await until(() => read(emcee, "level").a === 1, "a's level");
  await sleep(150);
  expect(read(emcee, "level")).toEqual({ a: 1 });
  expect(read(emcee, "pointer")).toEqual({});
  for (const socket of [...strays, a, emcee]) {
    socket.close();
  }
});

test("reduce's latest samples and the derived channels never hold a host's", async () => {
  const uuid = crypto.randomUUID();
  const front = await screen(uuid, "front");
  const emcee = await screen(uuid, "emcee");
  const a = await screen(uuid, "participant", "a");
  front.sample("pointer", 1);
  a.sample("level", 5);
  await until(() => read(emcee, "pointer")[front.id] === 1, "the pointer on the emcee");
  await until(() => "a" in read(emcee, "seen"), "who's sent a level");
  expect(read(emcee, "seen")).toEqual({ a: ["a"] });
  await emcee.act({ shared: false });
  await until(() => emcee.getSnapshot().view?.saved.length !== 0, "what reduce read");
  expect(emcee.getSnapshot().view?.saved).toEqual(["level a"]);
  for (const room of [front, emcee, a]) {
    room.close();
  }
});

/** A feature with one name on both kinds of stream doesn't compile. */
type Clashing = Omit<PointersTypes, "hostStreams"> & { hostStreams: { level: number } };
// @ts-expect-error: the schemas' type is a message naming the clash.
export const clash: Feature<Clashing>["hostStreams"] = { level: pointers.streams!.level };
