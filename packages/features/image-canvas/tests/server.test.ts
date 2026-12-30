import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom, readStream } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import type { Role } from "@workspace/room";
import { DEFAULT_CURSORS } from "@workspace/touch-canvas";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { z } from "zod";
import { imageCanvas } from "../src/feature.ts";
import type { ImageCanvasTypes } from "../src/feature.ts";
import { picturePath, picturesPath } from "../src/pictures.ts";
import { touchCrowd } from "../src/simulation/index.ts";
import { until } from "@workspace/room/testing";

// Runs tests/worker, the feature's room and pictures alone, built by the package's test script. Its
// network is a stand-in, which gives a different picture every time it's asked.
const server = createTestServer({
  root: import.meta.dirname,
  workers: [{ projectDir: "./worker" }],
});
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

type Screen<R extends Role> = RoomConnection<ImageCanvasTypes, R>;

async function screen<R extends Role>(uuid: string, role: R, pid?: string): Promise<Screen<R>> {
  const room = connectRoom<ImageCanvasTypes, R>({
    feature: imageCanvas,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
  await until(() => room.getSnapshot().status === "open", `${role} open`);
  return room;
}

/** Everyone's fingers by pid, as a screen has them now. */
const touches = ({ streams }: Pick<Screen<Role>, "streams">) =>
  Object.fromEntries(readStream(streams, "touch"));

/** The picture a front or a phone shows. */
const shown = (on: Pick<Screen<"front">, "getSnapshot">) => on.getSnapshot().view?.picture;

/** The emcee, the front and two phones in one session. */
async function room() {
  const uuid = crypto.randomUUID();
  const [emcee, front] = [await screen(uuid, "emcee"), await screen(uuid, "front")];
  const [a, b] = [await screen(uuid, "participant", "a"), await screen(uuid, "participant", "b")];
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

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MB = 1024 * 1024;

/** `size` bytes that start as `start` does and are otherwise like no other's. */
function bytes(start: ReadonlyArray<number>, size = 64) {
  const all = new Uint8Array(size);
  crypto.getRandomValues(all.subarray(0, Math.min(size, 64)));
  all.set(start);
  return all;
}

const get = (session: string, id: string) => fetch(`http://${host}${picturePath(session, id)}`);

const bodyOf = async (response: Response) => new Uint8Array(await response.arrayBuffer());

const upload = (session: string, body: Uint8Array<ArrayBuffer> | string, type = "image/png") =>
  fetch(`http://${host}${picturesPath(session)}`, {
    method: "POST",
    body,
    headers: { "Content-Type": type },
  });

const link = (session: string, url: string) =>
  upload(session, JSON.stringify({ url }), "application/json");

/** The id a request to add a picture answered with. */
async function idOf(response: Response): Promise<string> {
  expect(response.status).toBe(200);
  return z.object({ picture: z.string().regex(/^[0-9a-f]{64}$/) }).parse(await response.json())
    .picture;
}

/** A refusal's status, once it's checked to come with words for the emcee. */
async function refusal(response: Response): Promise<number> {
  z.object({ error: z.string().regex(/\w+ \w+/) }).parse(await response.json());
  return response.status;
}

test("a default is fetched once, kept, and the same for every session", async () => {
  const first = await get(crypto.randomUUID(), "feelings");
  expect(first.status).toBe(200);
  // The site called it text.
  expect(first.headers.get("Content-Type")).toBe("image/png");
  expect(first.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(first.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
  expect(first.headers.get("Cache-Control")).toBe("public, max-age=3600");
  const picture = await bodyOf(first);
  const second = await get(crypto.randomUUID(), "feelings");
  expect(second.headers.get("Content-Type")).toBe("image/png");
  // The stand-in never gives the same bytes twice, so these came from the bucket.
  expect(await bodyOf(second)).toEqual(picture);
});

test("two first loads of a default at once both work", async () => {
  const session = crypto.randomUUID();
  const loads = await Promise.all([get(session, "science"), get(session, "science")]);
  expect(loads.map(({ status }) => status)).toEqual([200, 200]);
  const kept = await bodyOf(await get(session, "science"));
  expect(await bodyOf(await get(session, "science"))).toEqual(kept);
});

test("a default whose site refuses is a 502, and a picture no one has a 404", async () => {
  const session = crypto.randomUUID();
  expect(await refusal(await get(session, "quadrants"))).toBe(502);
  expect(await refusal(await get(session, "cats"))).toBe(404);
  expect(await refusal(await get(session, "0".repeat(64)))).toBe(404);
});

test("uploaded pictures are served back to their session, by what they are, and to no other", async () => {
  const session = crypto.randomUUID();
  const kinds = [
    { type: "image/png", start: PNG },
    { type: "image/jpeg", start: [0xff, 0xd8, 0xff, 0xe0] },
    { type: "image/webp", start: [...Buffer.from("RIFF\u0010\0\0\0WEBP", "latin1")] },
    { type: "image/gif", start: [...Buffer.from("GIF89a")] },
  ];
  for (const { type, start } of kinds) {
    const picture = bytes(start);
    // Sent as a type it isn't: only its bytes count.
    const id = await idOf(await upload(session, picture, "text/html"));
    const back = await get(session, id);
    expect(back.headers.get("Content-Type")).toBe(type);
    expect(back.headers.get("Cache-Control")).toContain("immutable");
    expect(await bodyOf(back)).toEqual(picture);
    expect(await idOf(await upload(session, picture))).toBe(id);
    expect((await get(crypto.randomUUID(), id)).status).toBe(404);
  }
});

test("a picture is added by its https link, and kept", async () => {
  const session = crypto.randomUUID();
  const id = await idOf(await link(session, "https://pictures.test/map.png"));
  const first = await get(session, id);
  expect(first.headers.get("Content-Type")).toBe("image/png");
  expect(await bodyOf(await get(session, id))).toEqual(await bodyOf(first));
});

test("what isn't a picture is refused, whatever it's called", async () => {
  const session = crypto.randomUUID();
  expect(await refusal(await upload(session, "Not a picture", "image/png"))).toBe(415);
  expect(await refusal(await upload(session, "<svg/>", "image/svg+xml"))).toBe(415);
  expect(await refusal(await upload(session, ""))).toBe(415);
  expect(await refusal(await link(session, "https://svg.test/a.png"))).toBe(415);
});

test("a picture of 10 MB is taken, and one over it refused, uploaded or linked", async () => {
  const session = crypto.randomUUID();
  await idOf(await upload(session, bytes(PNG, 10 * MB)));
  expect(await refusal(await upload(session, bytes(PNG, 10 * MB + 1)))).toBe(413);
  expect(await refusal(await link(session, "https://large.test/a.png"))).toBe(413);
});

test("a link that isn't https is refused, and one whose site fails says to paste the picture", async () => {
  const session = crypto.randomUUID();
  for (const url of ["http://pictures.test/a.png", "a.png", "javascript:alert(1)", ""]) {
    expect(await refusal(await link(session, url))).toBe(400);
  }
  expect(await refusal(await upload(session, "{", "application/json"))).toBe(400);
  for (const site of ["refuses", "down"]) {
    const response = await link(session, `https://${site}.test/a.png`);
    expect(response.status).toBe(502);
    expect(await response.text()).toMatch(/paste it here/);
  }
});

test("a room saved before cursors had a size has the usual one", () => {
  const { sizePercent: _, ...cursors } = DEFAULT_CURSORS;
  const saved = Object.assign({}, imageCanvas.initial, { cursors });
  const room = { now: 0, present: new Set<string>() };
  expect(imageCanvas.views.front(saved, room).cursors).toEqual(DEFAULT_CURSORS);
  expect(imageCanvas.views.emcee(saved, room).cursors).toEqual(DEFAULT_CURSORS);
});

test("a room starts on Feelings; an added picture joins the grid, and shows once picked", async () => {
  const { uuid, emcee, front, a, b, close } = await room();
  expect(front.getSnapshot().view).toEqual({ picture: "feelings", cursors: DEFAULT_CURSORS });
  await until(() => emcee.getSnapshot().view?.here === 2, "two people here");

  const picture = await idOf(await upload(uuid, bytes(PNG)));
  await emcee.act({ type: "add", picture });
  await emcee.act({ type: "add", picture });
  await until(() => emcee.getSnapshot().view?.added.length === 1, "the added picture");
  expect(emcee.getSnapshot().view).toEqual({
    picture: "feelings",
    cursors: DEFAULT_CURSORS,
    added: [picture],
    here: 2,
  });
  expect(shown(front)).toBe("feelings");

  for (const pick of [picture, "values"]) {
    await emcee.act({ type: "pick", picture: pick });
    for (const other of [front, a, b]) {
      await until(() => shown(other) === pick, "the picture picked");
    }
  }

  // One that was never added.
  await emcee.act({ type: "pick", picture: "f".repeat(64) });
  await emcee.act({ type: "cursors", cursors: { ...DEFAULT_CURSORS, avatars: "thumbs" } });
  await until(() => front.getSnapshot().view?.cursors.avatars === "thumbs", "the avatars");
  expect(shown(front)).toBe("values");
  close();
});

test("only the emcee acts, and only as this feature allows: nothing of valence's", async () => {
  const { uuid, front, close } = await room();
  // Untyped clients, as a stray page could be: the room checks each action.
  const stray = (query: Record<string, string>) =>
    new AgentClient({ agent: imageCanvas.name, name: uuid, host, protocol: "ws", query });
  const [stage, guest, watcher] = [
    stray({ role: "emcee" }),
    stray({ role: "participant", pid: "c" }),
    stray({ role: "front" }),
  ];
  for (const action of [
    { type: "show", front: { display: "neighbourhoods" } },
    { type: "configure", settings: {} },
    { type: "inputs", inputs: [] },
    { type: "canvas", canvas: { ...DEFAULT_CURSORS, onFront: true } },
    { type: "cursors", cursors: { ...DEFAULT_CURSORS, onFront: true } },
    { type: "add", picture: "https://pictures.test/a.png" },
    { type: "pick", picture: "cats" },
  ]) {
    await expect(stage.call("act", [action])).rejects.toThrow(/emcee action/);
  }
  const pick = { type: "pick", picture: "values" };
  await expect(guest.call("act", [pick])).rejects.toThrow(/participant action/);
  await expect(watcher.call("act", [pick])).rejects.toThrow(/can't act/);
  expect(front.getSnapshot().view?.picture).toBe("feelings");
  for (const client of [stage, guest, watcher]) {
    client.close();
  }
  close();
});

test("a finger's place reaches the front and the other phones, as does lifting it and leaving", async () => {
  const { front, a, b, close } = await room();
  a.sample("touch", { x: 0.25, y: 0.75 });
  for (const other of [front, b]) {
    await until(() => touches(other).a !== undefined, "a's cursor");
    expect(touches(other).a).toEqual({ x: 0.25, y: 0.75 });
  }
  // One off the picture is refused, so the next to arrive is the lift.
  a.sample("touch", { x: 1.2, y: 0.5 });
  a.sample("touch", null);
  const heard: Array<unknown> = [];
  const listen = front.streams.subscribe(() => heard.push(touches(front).a));
  for (const other of [front, b]) {
    await until(() => touches(other).a === null, "a's finger lifted");
  }
  expect(heard).toEqual([null]);
  listen();
  a.close();
  for (const other of [front, b]) {
    await until(() => !("a" in touches(other)), "a gone");
  }
  close();
});

test("the emcee takes everyone's cursors off phones, not off the front, and puts them back", async () => {
  const { emcee, front, a, b, close } = await room();
  a.sample("touch", { x: 0.1, y: 0.1 });
  await until(() => "a" in touches(b), "a's cursor on b");

  await emcee.act({ type: "cursors", cursors: { ...DEFAULT_CURSORS, cursorsOnPhones: false } });
  await until(() => Object.keys(touches(b)).length === 0, "no cursors on b");
  a.sample("touch", { x: 0.2, y: 0.2 });
  await until(() => touches(front).a?.x === 0.2, "a's move on the front");
  expect(touches(b)).toEqual({});

  await emcee.act({ type: "cursors", cursors: DEFAULT_CURSORS });
  await until(() => "a" in touches(b), "a's cursor back on b");
  expect(touches(b).a).toEqual({ x: 0.2, y: 0.2 });
  close();
});

test("sims join, touch the picture, move, lift now and then, and leave", async () => {
  const uuid = crypto.randomUUID();
  const front = await screen(uuid, "front");
  const sims = touchCrowd(uuid, { host, protocol: "ws" });
  sims.start(10);
  await until(() => Object.keys(touches(front)).length === 10, "everyone's touches", 10_000);
  const first = JSON.stringify(touches(front));
  await until(() => Object.values(touches(front)).includes(null), "a finger lifted", 15_000);
  expect(JSON.stringify(touches(front))).not.toBe(first);
  sims.crowd.stop();
  await until(() => Object.keys(touches(front)).length === 0, "everyone gone");
  front.close();
}, 30_000);
