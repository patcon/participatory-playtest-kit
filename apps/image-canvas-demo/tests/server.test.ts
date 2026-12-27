import { createHash } from "node:crypto";
import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { imageCanvas } from "@workspace/image-canvas/feature";
import type { ImageCanvasTypes } from "@workspace/image-canvas/feature";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/image-canvas; this checks the demo's Worker serves its room and its pictures beside the demo room.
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

test("the demo's Worker serves the image canvas's room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: imageCanvas, session, host, protocol: "ws" } as const;
  const front = connectRoom<ImageCanvasTypes, "front">({ ...target, role: "front" });
  const person = connectRoom<ImageCanvasTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  person.samples({ touch: { x: 0.5, y: 0.5 } });
  const cursor = () => front.streams.getSnapshot().get("touch")?.get("person");
  await until(() => cursor() !== undefined, "the front sees the person's finger");
  expect(cursor()).toEqual({ x: 0.5, y: 0.5 });
  front.close();
  person.close();
});

test("the demo's Worker keeps and serves a session's pictures", async () => {
  const pictures = `http://${host}/agents/${imageCanvas.name}/${crypto.randomUUID()}/pictures`;
  const body = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const picture = createHash("sha256").update(body).digest("hex");
  const added = await fetch(pictures, { method: "POST", body });
  expect(await added.json()).toEqual({ picture });
  const kept = await fetch(`${pictures}/${picture}`);
  expect(kept.headers.get("Content-Type")).toBe("image/png");
  expect(new Uint8Array(await kept.arrayBuffer())).toEqual(body);
});
