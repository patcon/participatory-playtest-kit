import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { valenceCanvas } from "@workspace/valence-canvas/feature";
import type { ValenceCanvasTypes } from "@workspace/valence-canvas/feature";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/valence-canvas; this checks the demo's Worker serves its room beside the demo room.
const server = createTestServer({ root: import.meta.dirname, workers: [{ projectDir: ".." }] });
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

test("the demo's Worker serves the valence canvas's room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: valenceCanvas, session, host, protocol: "ws" } as const;
  const front = connectRoom<ValenceCanvasTypes, "front">({ ...target, role: "front" });
  const person = connectRoom<ValenceCanvasTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  person.samples({ touch: { x: 0.5, y: 0.5 }, valence: 0, activity: "active" });
  const cursor = () => front.streams.getSnapshot().get("touch")?.get("person");
  await until(() => cursor() !== undefined, "the front sees the person's finger");
  expect(cursor()).toEqual({ x: 0.5, y: 0.5 });
  front.close();
  person.close();
});
