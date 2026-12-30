import { createHash } from "node:crypto";
import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { deriveLayout } from "@workspace/demo-shell";
import { connectDemoSession } from "@workspace/demo-shell/client";
import type { DemoSocketEvent } from "@workspace/demo-shell/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { arrivals } from "@workspace/arrivals/feature";
import type { ArrivalsTypes } from "@workspace/arrivals/feature";
import { counter } from "@workspace/counter/feature";
import type { CounterTypes } from "@workspace/counter/feature";
import { imageCanvas } from "@workspace/image-canvas/feature";
import type { ImageCanvasTypes } from "@workspace/image-canvas/feature";
import { seatMap } from "@workspace/seat-map/feature";
import type { SeatMapTypes } from "@workspace/seat-map/feature";
import { matchmaking } from "@workspace/matchmaking/feature";
import type { MatchmakingTypes } from "@workspace/matchmaking/feature";
import { joinCanvas } from "@workspace/tldraw/headless";
import { valenceCanvas } from "@workspace/valence-canvas/feature";
import type { ValenceCanvasTypes } from "@workspace/valence-canvas/feature";
import { valence } from "@workspace/valence/feature";
import type { ValenceTypes } from "@workspace/valence/feature";
import { valenceStatements } from "@workspace/valence-statements/feature";
import { stockedValenceStatements } from "@workspace/valence-statements/stocked";
import type { ValenceStatementsTypes } from "@workspace/valence-statements/feature";
import { valenceWatchParty } from "@workspace/valence-watch-party/feature";
import type { ValenceWatchPartyTypes } from "@workspace/valence-watch-party/feature";
import { until } from "@workspace/room/testing";

// Runs the app's own Worker, built by the package's test script. Each feature's own behaviour is
// tested in its package; this checks one Worker serves every feature's room beside the demo room.
const server = createTestServer({ root: import.meta.dirname, workers: [{ projectDir: ".." }] });
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

function target<F>(feature: F) {
  return { feature, session: crypto.randomUUID(), host, protocol: "ws" } as const;
}

test("the Worker serves the counter's room", async () => {
  const at = target(counter);
  const emcee = connectRoom<CounterTypes, "emcee">({ ...at, role: "emcee" });
  const person = connectRoom<CounterTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  await person.act({ type: "increment" });
  await until(() => emcee.getSnapshot().view?.count === 1, "the emcee sees 1");
  emcee.close();
  person.close();
});

test("the Worker serves the arrivals room", async () => {
  const at = target(arrivals);
  const emcee = connectRoom<ArrivalsTypes, "emcee">({ ...at, role: "emcee" });
  const person = connectRoom<ArrivalsTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  await person.act({ type: "ready" });
  await until(() => emcee.getSnapshot().view?.count === 1, "the emcee sees 1");
  emcee.close();
  person.close();
});

test("the Worker serves the seat map's room", async () => {
  const at = target(seatMap);
  const emcee = connectRoom<SeatMapTypes, "emcee">({ ...at, role: "emcee" });
  const person = connectRoom<SeatMapTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  await until(() => emcee.getSnapshot().view?.nodes.length === 1, "the emcee sees the person");
  expect(emcee.getSnapshot().view?.nodes[0]).toMatchObject({ id: "person", present: true });
  emcee.close();
  person.close();
});

test("the Worker serves the matchmaking room", async () => {
  const at = target(matchmaking);
  const emcee = connectRoom<MatchmakingTypes, "emcee">({ ...at, role: "emcee" });
  const person = connectRoom<MatchmakingTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  await person.act({ type: "ready" });
  await until(
    () => emcee.getSnapshot().view?.participants[0]?.status === "waiting",
    "the emcee sees the person waiting",
  );
  emcee.close();
  person.close();
});

test("the Worker serves the valence room", async () => {
  const at = target(valence);
  const emcee = connectRoom<ValenceTypes, "emcee">({ ...at, role: "emcee" });
  const person = connectRoom<ValenceTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  person.sample("valence", -0.5);
  await until(
    () => emcee.streams.getSnapshot().get("valence")?.get("person") === -0.5,
    "the emcee sees −0.5",
  );
  emcee.close();
  person.close();
});

test("the Worker serves the valence-statements room", async () => {
  const at = target(valenceStatements);
  const emcee = connectRoom<ValenceStatementsTypes, "emcee">({ ...at, role: "emcee" });
  const person = connectRoom<ValenceStatementsTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  person.sample("valence", -0.5);
  await until(
    () => emcee.streams.getSnapshot().get("valence")?.get("person") === -0.5,
    "the emcee sees −0.5",
  );
  expect(emcee.getSnapshot().view?.items).toEqual(stockedValenceStatements.initial.items);
  emcee.close();
  person.close();
});

test("the Worker serves the valence canvas's room", async () => {
  const at = target(valenceCanvas);
  const front = connectRoom<ValenceCanvasTypes, "front">({ ...at, role: "front" });
  const person = connectRoom<ValenceCanvasTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  person.samples({ touch: { x: 0.5, y: 0.5 }, valence: 0, activity: "active" });
  await until(
    () => front.streams.getSnapshot().get("touch")?.get("person") !== undefined,
    "the front sees the person's finger",
  );
  front.close();
  person.close();
});

test("the Worker serves the valence watch party's room", async () => {
  const at = target(valenceWatchParty);
  const front = connectRoom<ValenceWatchPartyTypes, "front">({ ...at, role: "front" });
  const person = connectRoom<ValenceWatchPartyTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  person.samples({ touch: { x: 0.5, y: 0.5 }, valence: 0, activity: "active" });
  await until(
    () => front.streams.getSnapshot().get("touch")?.get("person") !== undefined,
    "the front sees the person's finger",
  );
  front.close();
  person.close();
});

test("the Worker serves the image canvas's room", async () => {
  const at = target(imageCanvas);
  const front = connectRoom<ImageCanvasTypes, "front">({ ...at, role: "front" });
  const person = connectRoom<ImageCanvasTypes, "participant">({
    ...at,
    role: "participant",
    pid: "person",
  });
  person.sample("touch", { x: 0.5, y: 0.5 });
  await until(
    () => front.streams.getSnapshot().get("touch")?.get("person") !== undefined,
    "the front sees the person's finger",
  );
  front.close();
  person.close();
});

test("the Worker keeps and serves the image canvas's pictures", async () => {
  const pictures = `http://${host}/agents/${imageCanvas.name}/${crypto.randomUUID()}/pictures`;
  const body = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const picture = createHash("sha256").update(body).digest("hex");
  const added = await fetch(pictures, { method: "POST", body });
  expect(await added.json()).toEqual({ picture });
  const kept = await fetch(`${pictures}/${picture}`);
  expect(kept.headers.get("Content-Type")).toBe("image/png");
  expect(new Uint8Array(await kept.arrayBuffer())).toEqual(body);
});

test("the Worker serves the tldraw room", async () => {
  const at = { session: crypto.randomUUID(), host, protocol: "ws" } as const;
  const front = joinCanvas("front", "front", { ...at, role: "front" });
  const person = joinCanvas("person", "person", { ...at, role: "participant" });
  await until(() => front.open && person.open, "both join");
  person.draw({ id: "line", x: 0, y: 0, points: [{ x: 0, y: 0 }], color: "red", done: true });
  await until(() => front.shapes().length === 1, "the front sees the line");
  front.close();
  person.close();
});

test("the Worker serves the demo room", async () => {
  const events: Array<DemoSocketEvent> = [];
  const session = connectDemoSession({
    uuid: crypto.randomUUID(),
    base: "/counter",
    formFactor: "desktop",
    manifest: { name: "Counter", toolPanes: [] },
    host,
    protocol: "ws",
    onSocketEvent: (event) => events.push(event),
  });
  await until(() => events.some((event) => event.type === "open"), "the demo socket opens");
  await until(
    () => deriveLayout(session.actor.getSnapshot()).kind === "qrInvite",
    "the room's roster arrives",
  );
  session.dispose();
});
