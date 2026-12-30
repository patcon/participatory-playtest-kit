import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom, readStream } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import type { ChannelsOf, Role } from "@workspace/room";
import { sleep, until } from "@workspace/room/testing";
import { createReporter } from "@workspace/valence-canvas/feature";
import type { Touch } from "@workspace/valence-canvas/feature";
import { AGREEMENT, DEFAULT_VALENCE_CURSORS } from "@workspace/valence-canvas/feature";
import { touchCrowd } from "@workspace/valence-canvas/simulation";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { LEVELS, valenceWatchParty } from "../src/feature.ts";
import type { EmceeAction, HostView, ValenceWatchPartyTypes } from "../src/feature.ts";
import type { PlayerReport } from "../src/player/report.ts";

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

type Channels = ChannelsOf<ValenceWatchPartyTypes>;
type Screen<R extends Role> = RoomConnection<ValenceWatchPartyTypes, R>;

const DEFAULTS: HostView = {
  videoId: "irc6creOFGs",
  thresholdPercent: 80,
  override: null,
  jumped: 0,
  canvasOnFront: true,
  captions: false,
  speed: 1,
  axisLabels: AGREEMENT,
  cursors: DEFAULT_VALENCE_CURSORS,
  here: 0,
};

async function screen<R extends Role>(uuid: string, role: R, pid?: string): Promise<Screen<R>> {
  const room = connectRoom<ValenceWatchPartyTypes, R>({
    feature: valenceWatchParty,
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
  return { ...room, touch: (at: Touch) => room.samples(report(at, LEVELS)) };
}

/** One channel's values by who sent them, as a screen has them now. */
function read<C extends keyof Channels & string>(
  { streams }: Pick<Screen<Role>, "streams">,
  channel: C,
): Record<string, Channels[C]> {
  return Object.fromEntries(readStream(streams, channel));
}

/** The emcee and the front of one session. */
async function room() {
  const uuid = crypto.randomUUID();
  const [emcee, front] = [await screen(uuid, "emcee"), await screen(uuid, "front")];
  const both = [emcee, front];
  return {
    uuid,
    emcee,
    front,
    /** Waits until both show `change` over what a room starts with. */
    shows: async (change: Partial<HostView>) => {
      const view = JSON.stringify({ ...DEFAULTS, ...change });
      const shown = () =>
        both.every((open) => JSON.stringify({ ...open.getSnapshot().view }) === view);
      await until(shown, `both to show ${JSON.stringify(change)}`);
    },
    close: () => {
      emcee.close();
      front.close();
    },
  };
}

/** A socket that sends what it likes, as a stray page could. */
function stray(uuid: string, query: Record<string, string>) {
  return new AgentClient({
    agent: valenceWatchParty.name,
    name: uuid,
    host,
    protocol: "ws",
    query,
  });
}

test("a room starts with its video, playing while 80% touch, the canvas on the front", async () => {
  const { shows, close } = await room();
  await shows({});
  close();
});

test("each of the emcee's settings reaches the front", async () => {
  const { emcee, shows, close } = await room();
  await emcee.act({ type: "threshold", thresholdPercent: 7 });
  await shows({ thresholdPercent: 7 });
  await emcee.act({ type: "canvasOnFront", canvasOnFront: false });
  await emcee.act({ type: "captions", captions: true });
  await emcee.act({ type: "speed", speed: 1.5 });
  await shows({ thresholdPercent: 7, canvasOnFront: false, captions: true, speed: 1.5 });
  const cursors = {
    cursorsOnPhones: false,
    avatars: "thumbs",
    sizePercent: 200,
    colorByValence: false,
  } as const;
  await emcee.act({ type: "cursors", cursors });
  await shows({ thresholdPercent: 7, canvasOnFront: false, captions: true, speed: 1.5, cursors });
  close();
});

test("the emcee's axis labels reach the front and the phones", async () => {
  const { uuid, emcee, shows, close } = await room();
  const guest = await phone(uuid, "a");
  const axisLabels = { negative: "neg", positive: "pos" };
  await emcee.act({ type: "axisLabels", axisLabels });
  await shows({ axisLabels, here: 1 });
  expect(guest.getSnapshot().view?.axisLabels).toEqual(axisLabels);
  await emcee.act({ type: "axisLabels", axisLabels: null });
  await shows({ axisLabels: null, here: 1 });
  guest.close();
  close();
});

test("quick jumps add up", async () => {
  const { emcee, shows, close } = await room();
  await Promise.all([10, 10, -10, 10].map((seconds) => emcee.act({ type: "jump", seconds })));
  await shows({ jumped: 20 });
  close();
});

test("the emcee overrides touch, and a new video has touch decide again", async () => {
  const { emcee, shows, close } = await room();
  await emcee.act({ type: "override", override: "play" });
  await shows({ override: "play" });
  await emcee.act({ type: "override", override: "pause" });
  await shows({ override: "pause" });
  await emcee.act({ type: "video", videoId: "M7lc1UVf-VE" });
  await shows({ videoId: "M7lc1UVf-VE", override: null });
  close();
});

test("only the emcee can act, not the front or phones", async () => {
  const { uuid, shows, close } = await room();
  const [front, guest] = [
    stray(uuid, { role: "front" }),
    stray(uuid, { role: "participant", pid: "a" }),
  ];
  const actions: Array<EmceeAction> = [
    { type: "override", override: "play" },
    { type: "video", videoId: "M7lc1UVf-VE" },
    { type: "threshold", thresholdPercent: 50 },
    { type: "jump", seconds: 10 },
    { type: "canvasOnFront", canvasOnFront: false },
    { type: "captions", captions: true },
    { type: "speed", speed: 2 },
    { type: "axisLabels", axisLabels: null },
    { type: "cursors", cursors: { ...DEFAULT_VALENCE_CURSORS, cursorsOnPhones: false } },
  ];
  for (const action of actions) {
    await expect(front.call("act", [action])).rejects.toThrow("This screen can't act.");
    await expect(guest.call("act", [action])).rejects.toThrow(/participant action/);
  }
  await shows({ here: 1 });
  front.close();
  guest.close();
  close();
});

test("a room saved before cursors had colorByValence has it on", () => {
  const { colorByValence: _, ...cursors } = DEFAULT_VALENCE_CURSORS;
  const saved = Object.assign({}, valenceWatchParty.initial, { cursors });
  const room = { now: 0, present: new Set<string>() };
  expect(valenceWatchParty.views.front(saved, room).cursors).toEqual(DEFAULT_VALENCE_CURSORS);
});

test("what isn't a video's id, a threshold or a jump is refused", async () => {
  const { uuid, shows, close } = await room();
  const emcee = stray(uuid, { role: "emcee" });
  for (const action of [
    { type: "video", videoId: "short" },
    { type: "video", videoId: "https://youtu.be/irc6creOFGs" },
    { type: "video", videoId: "irc6creOFG?" },
    { type: "threshold", thresholdPercent: 4 },
    { type: "threshold", thresholdPercent: 101 },
    { type: "threshold", thresholdPercent: 50.5 },
    { type: "jump", seconds: "10" },
    { type: "override", override: "stop" },
    { type: "cursors", cursors: { ...DEFAULT_VALENCE_CURSORS, colour: "red" } },
    { type: "cursors", cursors: { ...DEFAULT_VALENCE_CURSORS, sizePercent: 1000 } },
  ]) {
    await expect(emcee.call("act", [action])).rejects.toThrow(/emcee action/);
  }
  await shows({});
  emcee.close();
  close();
});

test("the emcee sees what the front's player is doing, until the front closes", async () => {
  const { emcee, front, close } = await room();
  const playing: PlayerReport = {
    status: "playing",
    videoId: "irc6creOFGs",
    seconds: 12,
    duration: 212,
  };
  front.sample("player", playing);
  await until(() => front.id in read(emcee, "player"), "the player on the emcee");
  expect(read(emcee, "player")).toEqual({ [front.id]: playing });
  front.close();
  await until(() => Object.keys(read(emcee, "player")).length === 0, "the player gone");
  close();
});

test("a finger reaches the front and the other phones, until the emcee takes cursors off phones", async () => {
  const { uuid, emcee, front, close } = await room();
  const [a, b] = [await phone(uuid, "a"), await phone(uuid, "b")];
  a.touch({ x: 0.95, y: 0.05 });
  for (const other of [front, b]) {
    await until(() => "a" in read(other, "touch"), "a's cursor");
    expect(read(other, "touch").a).toEqual({ x: 0.95, y: 0.05 });
    expect(read(other, "valence").a).toBe(1);
  }

  await emcee.act({
    type: "cursors",
    cursors: { ...DEFAULT_VALENCE_CURSORS, cursorsOnPhones: false },
  });
  await until(() => Object.keys(read(b, "touch")).length === 0, "no cursors on b");
  expect(b.getSnapshot().view?.cursors.cursorsOnPhones).toBe(false);
  a.touch(null);
  await until(() => read(front, "touch").a === null, "a's lift on the front");
  await sleep(100);
  expect(read(b, "touch")).toEqual({});

  await emcee.act({ type: "cursors", cursors: DEFAULT_VALENCE_CURSORS });
  await until(() => "a" in read(b, "touch"), "a back on b");
  a.close();
  b.close();
  close();
});

test("someone on two devices counts once, as here and as touching", async () => {
  const { uuid, front, shows, close } = await room();
  const [one, two] = [await phone(uuid, "a"), await phone(uuid, "a")];
  const other = await phone(uuid, "b");
  await shows({ here: 2 });
  one.touch({ x: 0.2, y: 0.2 });
  two.touch({ x: 0.4, y: 0.4 });
  other.touch({ x: 0.6, y: 0.6 });
  await until(() => "b" in read(front, "touch"), "b's finger");
  expect(Object.keys(read(front, "touch")).toSorted()).toEqual(["a", "b"]);
  one.close();
  two.close();
  await shows({ here: 1 });
  other.close();
  close();
});

test("sims join, touch, move and leave", async () => {
  const { uuid, front, shows, close } = await room();
  const sims = touchCrowd(uuid, {
    feature: valenceWatchParty,
    levels: LEVELS,
    host,
    protocol: "ws",
  });
  sims.start(10);
  const touches = () => read(front, "touch");
  const down = () => Object.values(touches()).filter((touch) => touch !== null).length;
  await until(() => Object.keys(touches()).length === 10 && down() > 0, "fingers down", 10_000);
  await shows({ here: 10 });
  const first = JSON.stringify(touches());
  await until(() => JSON.stringify(touches()) !== first, "a finger moved");
  sims.crowd.stop();
  await until(() => Object.keys(touches()).length === 0, "everyone gone");
  await shows({ here: 0 });
  close();
}, 30_000);
