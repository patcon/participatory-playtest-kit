import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom, readStream } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import type { ChannelsOf, Role } from "@workspace/room";
import { DEFAULT_NEIGHBOURHOODS } from "@workspace/valence/display";
import { DEFAULT_SETTINGS } from "@workspace/valence/feature";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { createReporter, DEFAULT_CANVAS, pointFor, valenceCanvas } from "../src/feature.ts";
import type { Touch, ValenceCanvasTypes } from "../src/feature.ts";
import { touchCrowd } from "../src/simulation/index.ts";
import { sleep, until } from "@workspace/room/testing";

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

type Channels = ChannelsOf<ValenceCanvasTypes>;
type Screen<R extends Role> = RoomConnection<ValenceCanvasTypes, R>;

async function screen<R extends Role>(uuid: string, role: R, pid?: string): Promise<Screen<R>> {
  const room = connectRoom<ValenceCanvasTypes, R>({
    feature: valenceCanvas,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
  await until(() => room.getSnapshot().status === "open", `${role} open`);
  return room;
}

/** A phone whose finger goes where it's told, saying what /participate would. */
async function phone(uuid: string, pid: string) {
  const room = await screen(uuid, "participant", pid);
  const report = createReporter();
  return {
    ...room,
    touch: (at: Touch) =>
      room.samples(report(at, room.getSnapshot().view?.levels ?? DEFAULT_SETTINGS.levels)),
  };
}

/** One channel's values by pid, as a screen has them now. */
function read<C extends keyof Channels & string>(
  { streams }: Pick<Screen<Role>, "streams">,
  channel: C,
): Record<string, Channels[C]> {
  return Object.fromEntries(readStream(streams, channel));
}

/** The emcee, the front and two phones in one session. */
async function room() {
  const uuid = crypto.randomUUID();
  const [emcee, front] = [await screen(uuid, "emcee"), await screen(uuid, "front")];
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  return {
    uuid,
    emcee,
    front,
    a,
    b,
    close: () => {
      for (const open of [emcee, front, a, b]) {
        open.close();
      }
    },
  };
}

test("a finger's place reaches the front and the other phones, as does lifting it and leaving", async () => {
  const { front, a, b, close } = await room();
  a.touch({ x: 0.25, y: 0.75 });
  for (const other of [front, b]) {
    await until(() => read(other, "touch").a !== undefined, "a's cursor");
    expect(read(other, "touch").a).toEqual({ x: 0.25, y: 0.75 });
  }
  // Phones get cursors and their valences, and nothing else of anyone's.
  expect(read(b, "activity")).toEqual({});

  a.touch(null);
  for (const other of [front, b]) {
    await until(() => read(other, "touch").a === null, "a's finger lifted");
  }
  a.close();
  for (const other of [front, b]) {
    await until(() => !("a" in read(other, "touch")), "a gone");
  }
  close();
});

test("the emcee takes everyone's cursors off phones, not off the front, and puts them back", async () => {
  const { emcee, front, a, b, close } = await room();
  a.touch({ x: 0.1, y: 0.1 });
  await until(() => "a" in read(b, "touch"), "a's cursor on b");

  await emcee.act({ type: "canvas", canvas: { ...DEFAULT_CANVAS, cursorsOnPhones: false } });
  await until(() => Object.keys(read(b, "touch")).length === 0, "no cursors on b");
  expect(b.getSnapshot().view?.canvas.cursorsOnPhones).toBe(false);
  a.touch({ x: 0.2, y: 0.2 });
  const moved = { x: 0.2, y: 0.2 };
  const onFront = () => JSON.stringify(read(front, "touch").a) === JSON.stringify(moved);
  await until(onFront, "a's move on the front");
  expect(read(b, "touch")).toEqual({});
  expect(read(b, "valence")).toEqual({});

  await emcee.act({ type: "canvas", canvas: DEFAULT_CANVAS });
  await until(() => "a" in read(b, "touch"), "a's cursor back on b");
  expect(read(b, "touch").a).toEqual(moved);
  close();
});

test("at a coarse resolution, the front and other phones get a cursor's snapped valence, for its colour", async () => {
  const { emcee, front, a, b, close } = await room();
  await emcee.act({ type: "configure", settings: { ...DEFAULT_SETTINGS, levels: 3 } });
  await until(() => a.getSnapshot().view?.levels === 3, "three levels");
  for (const [valence, level] of [
    [0.8, 1],
    [0.1, 0],
    [-0.9, -1],
  ]) {
    a.touch(pointFor(valence, 0.5));
    for (const other of [front, b]) {
      await until(() => read(other, "valence").a === level, `a at ${level}`);
    }
  }
  close();
});

test("a touch is a valence too, and lifting the finger ends it", async () => {
  const { emcee, front, a, b, close } = await room();
  a.touch({ x: 0.95, y: 0.05 });
  b.touch({ x: 0.05, y: 0.95 });
  for (const other of [emcee, front]) {
    await until(() => Object.keys(read(other, "valence")).length === 2, "both valences");
    expect(read(other, "valence")).toEqual({ a: 1, b: -1 });
    expect(read(other, "activity")).toEqual({ a: "active", b: "active" });
  }
  a.touch(null);
  await until(() => read(emcee, "valence").a === null, "no valence from a");
  expect(read(emcee, "activity").a).toBe("idle");
  close();
});

test("fingers moving in two camps land in valence's groups", async () => {
  const uuid = crypto.randomUUID();
  const front = await screen(uuid, "front");
  // Six a camp: in fewer than the kNN graph's 8 neighbours, everyone neighbours everyone.
  const ids = Array.from({ length: 12 }, (_, i) => `p${i}`);
  const phones = await Promise.all(ids.map((pid) => phone(uuid, pid)));
  for (let step = 0; step < 20; step += 1) {
    for (const [i, { touch }] of phones.entries()) {
      const swing = (i < 6 ? 1 : -1) * (0.8 * Math.sin(1 + step / 3) + 0.01 * i);
      touch(pointFor(swing, i / ids.length));
    }
    await sleep(50);
  }
  /** The groups the phones of one camp are in. */
  const groupsOf = (pids: ReadonlyArray<string>) =>
    new Set(pids.map((pid) => read(front, "cluster")[pid]?.group));
  const split = () => {
    const [up, down] = [groupsOf(ids.slice(0, 6)), groupsOf(ids.slice(6))];
    return up.size === 1 && down.size === 1 && up.isDisjointFrom(down);
  };
  const grouped = () => Object.keys(read(front, "cluster")).length === ids.length;
  await until(() => grouped() && split(), "a group a camp", 8000);
  for (const open of [front, ...phones]) {
    open.close();
  }
}, 15_000);

test("the front starts on the canvas; showing one of valence's displays takes it off, until the emcee puts it back", async () => {
  const { emcee, front, close } = await room();
  expect(front.getSnapshot().view?.canvas).toEqual(DEFAULT_CANVAS);
  expect(DEFAULT_CANVAS.onFront).toBe(true);

  await emcee.act({ type: "show", front: DEFAULT_NEIGHBOURHOODS });
  await until(() => front.getSnapshot().view?.canvas.onFront === false, "the canvas off");
  expect(front.getSnapshot().view?.valence.display).toEqual(DEFAULT_NEIGHBOURHOODS);

  await emcee.act({ type: "canvas", canvas: { ...DEFAULT_CANVAS, onFront: true } });
  await until(() => front.getSnapshot().view?.canvas.onFront === true, "the canvas back");
  close();
});

test("the emcee's avatars reach every screen; an image is refused, as is a phone setting the canvas", async () => {
  const { uuid, emcee, front, a, close } = await room();
  const canvas = { ...DEFAULT_CANVAS, avatars: "thumbs", colorByValence: false } as const;
  await emcee.act({ type: "canvas", canvas });
  for (const other of [front, a]) {
    await until(() => other.getSnapshot().view?.canvas.avatars === "thumbs", "the avatars");
    expect(other.getSnapshot().view?.canvas).toEqual(canvas);
  }

  // Untyped clients, as a stray page could be: the room checks each action.
  const stray = (query: Record<string, string>) =>
    new AgentClient({ agent: valenceCanvas.name, name: uuid, host, protocol: "ws", query });
  const [stage, guest] = [stray({ role: "emcee" }), stray({ role: "participant", pid: "c" })];
  const image = "https://example.com/map.png";
  await expect(
    stage.call("act", [{ type: "canvas", canvas: { ...DEFAULT_CANVAS, image } }]),
  ).rejects.toThrow(/emcee action/);
  await expect(guest.call("act", [{ type: "canvas", canvas }])).rejects.toThrow(
    /participant action/,
  );
  expect(front.getSnapshot().view?.canvas).toEqual(canvas);
  stage.close();
  guest.close();
  close();
});

test("a room saved before the canvas had colorByValence has it on", () => {
  const { colorByValence: _, ...canvas } = DEFAULT_CANVAS;
  const saved = Object.assign({}, valenceCanvas.initial, { canvas });
  const room = { now: 0, present: new Set<string>() };
  expect(valenceCanvas.views.front(saved, room).canvas).toEqual(DEFAULT_CANVAS);
});

test("a touch off the canvas is refused, and the last one on it stands", async () => {
  const { front, a, close } = await room();
  a.touch({ x: 0.5, y: 0.5 });
  await until(() => read(front, "touch").a !== undefined, "a's cursor");
  a.samples({ touch: { x: 1.2, y: 0.5 }, activity: "active" });
  a.samples({ touch: { x: 0.5, y: -0.1 }, activity: "idle" });
  // The good channel of the same frame gets through, so the bad one has been seen.
  await until(() => read(front, "activity").a === "idle", "the later frame");
  expect(read(front, "touch").a).toEqual({ x: 0.5, y: 0.5 });
  close();
});

test("sims join, touch at the emcee's levels, move, and leave", async () => {
  const uuid = crypto.randomUUID();
  const [emcee, front] = [await screen(uuid, "emcee"), await screen(uuid, "front")];
  await emcee.act({ type: "configure", settings: { ...DEFAULT_SETTINGS, levels: 21 } });
  const sims = touchCrowd(uuid, { host, protocol: "ws" });
  sims.start(10);
  const touches = () => read(front, "touch");
  await until(() => Object.keys(touches()).length === 10, "everyone's touches", 10_000);
  const first = JSON.stringify(touches());
  const heard = new Set<number | null>();
  const listen = front.streams.subscribe(() => {
    for (const value of Object.values(read(front, "valence"))) {
      heard.add(value);
    }
  });
  await until(() => heard.size >= 4, "a few levels", 10_000);
  // 21 levels are steps of 0.1.
  expect([...heard].filter((v) => v !== null && Math.round(v * 10) / 10 !== v)).toEqual([]);
  expect(JSON.stringify(touches())).not.toBe(first);
  listen();
  sims.crowd.stop();
  await until(() => Object.keys(touches()).length === 0, "everyone gone");
  emcee.close();
  front.close();
}, 30_000);
