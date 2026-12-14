import { expect, test } from "vite-plus/test";
import { RawDevice, sleep, until, roomServer } from "./harness.ts";

const srv = roomServer();
const ROOM = "room-1";

async function connect(id: string, ff: "desktop" | "phone") {
  const d = new RawDevice(srv.url(), ROOM, { ff, _pk: id });
  await d.nth("demo.roster");
  return d;
}

/** Messages from one connection are handled in order, so a later join proves an earlier close was handled. */
async function settle(watcher: RawDevice) {
  const joins = watcher.of("demo.joined").length;
  const probe = new RawDevice(srv.url(), ROOM, { ff: "desktop", _pk: `probe-${joins}` });
  await watcher.nth("demo.joined", joins + 1);
  await probe.close();
  await until(() => watcher.of("demo.left").some((m) => m.peer.id === `probe-${joins}`));
}

test("roster on connect, joined to the others", async () => {
  const d = await connect("d", "desktop");
  expect(await d.nth("demo.roster")).toEqual({
    type: "demo.roster",
    self: "d",
    assignment: "normal",
    theme: "light",
    peers: [],
  });
  const p = await connect("p", "phone");
  expect(await p.nth("demo.roster")).toEqual({
    type: "demo.roster",
    self: "p",
    assignment: "normal",
    theme: "light",
    peers: [{ id: "d", formFactor: "desktop" }],
  });
  expect((await d.nth("demo.joined")).peer).toEqual({ id: "p", formFactor: "phone" });
});

test("swap, drop, rejoin: the phone resumes the swapped role", async () => {
  const d = await connect("d", "desktop");
  const p = await connect("p", "phone");
  d.send({ type: "demo.assign", assignment: "swapped" });
  expect((await p.nth("demo.assigned")).assignment).toBe("swapped");

  await p.close();
  expect((await d.nth("demo.left")).peer).toEqual({ id: "p", formFactor: "phone" });

  const back = await connect("p", "phone");
  expect((await back.nth("demo.roster")).assignment).toBe("swapped");
  expect((await d.nth("demo.joined", 2)).peer.id).toBe("p");
});

test("a swap made while the phone is away applies when it returns", async () => {
  const d = await connect("d", "desktop");
  const p = await connect("p", "phone");
  await p.close();
  await d.nth("demo.left");
  d.send({ type: "demo.assign", assignment: "swapped" });
  await settle(d);

  const back = await connect("p2", "phone");
  expect((await back.nth("demo.roster")).assignment).toBe("swapped");
  await settle(d);
  // the first phone's reset, then the swap's echo; the returning phone resets nothing
  expect(d.of("demo.assigned").map((m) => m.assignment)).toEqual(["normal", "swapped"]);
});

test("late close of a replaced socket with the SAME connection id announces nothing", async () => {
  const d = await connect("d", "desktop");
  const old = await connect("p", "phone");
  // The agents client reuses `_pk` across reconnects: the new socket opens first.
  const fresh = await connect("p", "phone");
  expect((await d.nth("demo.joined", 2)).peer.id).toBe("p");

  await old.close(3001);
  await settle(d);
  expect(d.of("demo.left").filter((m) => m.peer.id === "p")).toEqual([]);

  const late = await connect("d2", "desktop");
  expect((await late.nth("demo.roster")).peers.filter((x) => x.id === "p")).toHaveLength(1);

  await fresh.close();
  await until(() => d.of("demo.left").some((m) => m.peer.id === "p"), "left p");
});

test("late close of a replaced socket with a NEW connection id is announced for that id", async () => {
  const d = await connect("d", "desktop");
  const old = await connect("p1", "phone");
  await connect("p2", "phone");
  await old.close();
  expect((await d.nth("demo.left")).peer).toEqual({ id: "p1", formFactor: "phone" });
  const late = await connect("d2", "desktop");
  expect((await late.nth("demo.roster")).peers.map((x) => x.id).sort()).toEqual(["d", "p2"]);
});

test("a second desktop tab sees the roster, swaps, and leaving it keeps the pair", async () => {
  const d1 = await connect("d1", "desktop");
  const p = await connect("p", "phone");
  const d2 = await connect("d2", "desktop");
  expect((await d2.nth("demo.roster")).peers).toEqual(
    expect.arrayContaining([
      { id: "d1", formFactor: "desktop" },
      { id: "p", formFactor: "phone" },
    ]),
  );

  d2.send({ type: "demo.assign", assignment: "swapped" });
  expect((await p.nth("demo.assigned")).assignment).toBe("swapped");
  expect((await d1.nth("demo.assigned", 2)).assignment).toBe("swapped");
  // echoed to the sender
  expect((await d2.nth("demo.assigned")).assignment).toBe("swapped");

  await d2.close();
  expect((await p.nth("demo.left")).peer.id).toBe("d2");
  expect((await d1.nth("demo.left")).peer.id).toBe("d2");
});

test("the first phone of a session starts as participant; later phones keep the role", async () => {
  const d = await connect("d", "desktop");
  // solo swap before any phone
  d.send({ type: "demo.assign", assignment: "swapped" });
  await settle(d);

  const p = await connect("p", "phone");
  expect((await p.nth("demo.roster")).assignment).toBe("normal");
  expect((await d.nth("demo.assigned", 2)).assignment).toBe("normal");

  d.send({ type: "demo.assign", assignment: "swapped" });
  await p.nth("demo.assigned");
  await p.close();
  const again = await connect("p2", "phone");
  expect((await again.nth("demo.roster")).assignment).toBe("swapped");
  await settle(d);
  // the solo swap's echo, the first phone's reset, the second swap's echo; no reset for p2
  expect(d.of("demo.assigned").map((m) => m.assignment)).toEqual(["swapped", "normal", "swapped"]);
});

test("sleep/wake mid-session keeps the assignment, phoneSeen and each socket's form factor", async () => {
  const d = await connect("d", "desktop");
  const p = await connect("p", "phone");
  d.send({ type: "demo.assign", assignment: "swapped" });
  await p.nth("demo.assigned");

  await srv.evict(ROOM, "hibernate");
  expect(d.ws.readyState).toBe(WebSocket.OPEN);
  expect(p.ws.readyState).toBe(WebSocket.OPEN);

  await p.close();
  expect((await d.nth("demo.left")).peer).toEqual({ id: "p", formFactor: "phone" });

  const back = await connect("p2", "phone");
  expect(await back.nth("demo.roster")).toEqual({
    type: "demo.roster",
    self: "p2",
    assignment: "swapped",
    theme: "light",
    peers: [{ id: "d", formFactor: "desktop" }],
  });
  await settle(d);
  expect(d.of("demo.assigned").map((m) => m.assignment)).toEqual(["normal", "swapped"]);

  // a swap after waking still reaches the phone
  await srv.evict(ROOM, "hibernate");
  d.send({ type: "demo.assign", assignment: "normal" });
  expect((await back.nth("demo.assigned")).assignment).toBe("normal");
});

test("the theme reaches every device, the sender too, and survives sleep and reconnect", async () => {
  const d = await connect("d", "desktop");
  const p = await connect("p", "phone");
  p.send({ type: "demo.theme", theme: "dark" });
  expect((await d.nth("demo.themed")).theme).toBe("dark");
  expect((await p.nth("demo.themed")).theme).toBe("dark");

  await srv.evict(ROOM, "hibernate");
  await p.close();
  const back = await connect("p", "phone");
  expect((await back.nth("demo.roster")).theme).toBe("dark");
});

test("a connection without a form factor is left open and untracked", async () => {
  const d = await connect("d", "desktop");
  const junk = new RawDevice(srv.url(), ROOM, { _pk: "junk" });
  await junk.opened;
  junk.ws.send("not json");
  junk.send({ type: "demo.assign", assignment: "swapped" });
  await sleep(100);
  await settle(d);
  expect(junk.ws.readyState).toBe(WebSocket.OPEN);
  expect(junk.messages).toEqual([]);
  expect(d.of("demo.joined").map((m) => m.peer.id)).not.toContain("junk");
  expect(d.of("demo.assigned")).toEqual([]);
  await junk.close();
});
