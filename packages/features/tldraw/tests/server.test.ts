import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import type { Role } from "@workspace/room";
import { joinCanvas } from "../src/headless.ts";
import type { HeadlessCanvas, Stroke } from "../src/headless.ts";
import { scribbleCrowd } from "../src/simulation/index.ts";

// Runs tests/worker, the canvas's room alone, built by the package's test script.
const server = createTestServer({
  root: import.meta.dirname,
  workers: [{ projectDir: "./worker" }],
});
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

async function until(done: () => boolean, what: string, ms = 5000): Promise<void> {
  const start = Date.now();
  while (!done()) {
    if (Date.now() - start > ms) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }
}

async function join(session: string, role: Role, pid: string): Promise<HeadlessCanvas> {
  const canvas = joinCanvas(pid, pid, { session, role, host, protocol: "ws" });
  await until(() => canvas.open, `${pid} joins`);
  return canvas;
}

function line(id: string): Stroke {
  return {
    id,
    x: 10,
    y: 20,
    points: [
      { x: 0, y: 0 },
      { x: 30, y: 40 },
    ],
    color: "blue",
    done: true,
  };
}

function ids(canvas: HeadlessCanvas): Array<string> {
  return canvas
    .shapes()
    .map((shape) => shape.id)
    .toSorted();
}

// Each canvas here sends the same sessionId, as two on one page do, so these also check that the
// room tells screens apart by storeId.
test("everyone in a session draws on one canvas, and another session has its own", async () => {
  const session = crypto.randomUUID();
  const emcee = await join(session, "emcee", "emcee");
  const ann = await join(session, "participant", "ann");
  const front = await join(session, "front", "front");
  const elsewhere = await join(crypto.randomUUID(), "participant", "bo");

  emcee.draw(line("from-emcee"));
  ann.draw(line("from-ann"));
  const both = ["shape:from-ann", "shape:from-emcee"];
  for (const canvas of [emcee, ann, front]) {
    await until(() => ids(canvas).length === 2, "both lines");
    expect(ids(canvas)).toEqual(both);
  }
  expect(ids(elsewhere)).toEqual([]);
  for (const canvas of [emcee, ann, front, elsewhere]) {
    canvas.close();
  }
});

test("the front can't draw, whatever its client sends", async () => {
  const session = crypto.randomUUID();
  const front = await join(session, "front", "front");
  const ann = await join(session, "participant", "ann");
  front.draw(line("from-front"));
  // The room takes a client's edits in order, so this one's arrival says the front's was dealt with.
  await until(() => ids(front).length === 0, "the front's line taken back");
  ann.draw(line("from-ann"));
  await until(() => ids(front).length === 1, "Ann's line on the front");
  expect(ids(front)).toEqual(["shape:from-ann"]);
  expect(ids(ann)).toEqual(["shape:from-ann"]);
  front.close();
  ann.close();
});

test("the drawing is still there after everyone has left", async () => {
  const session = crypto.randomUUID();
  const ann = await join(session, "participant", "ann");
  const bo = await join(session, "participant", "bo");
  ann.draw(line("kept"));
  await until(() => ids(bo).length === 1, "the line is saved");
  ann.close();
  bo.close();
  const later = await join(session, "participant", "cy");
  expect(ids(later)).toEqual(["shape:kept"]);
  later.close();
});

test("a request without a role or a WebSocket is refused", async () => {
  const url = `http://${host}/agents/tldraw/${crypto.randomUUID()}`;
  expect((await fetch(url)).status).toBe(426);
  const ws = new WebSocket(`${url.replace("http", "ws")}?storeId=a`);
  await until(() => ws.readyState === WebSocket.CLOSED, "refused");
});

test("sims' lines reach everyone, and stop when the crowd does", { timeout: 15_000 }, async () => {
  const session = crypto.randomUUID();
  const front = await join(session, "front", "front");
  const crowd = scribbleCrowd({ session, host, protocol: "ws", seed: 1 });
  crowd.start(3);
  await until(() => crowd.getState().open === 3, "three sims");
  await until(
    () => new Set(ids(front).map((id) => id.replace(/-\d+$/, ""))).size === 3,
    "a line from each",
    8000,
  );
  crowd.stop();
  expect(crowd.getState().open).toBe(0);
  front.close();
});
