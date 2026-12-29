import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { joinCanvas } from "@workspace/tldraw/headless";
import { until } from "@workspace/room/testing";

// Runs the app's own Worker, built by the package's test script. The canvas's own behaviour is
// tested in packages/features/tldraw; this checks the app's Worker serves its room.
const server = createTestServer({ root: import.meta.dirname, workers: [{ projectDir: ".." }] });
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

test("the Worker serves the canvas's room", async () => {
  const target = { session: crypto.randomUUID(), host, protocol: "ws" } as const;
  const front = joinCanvas("front", "front", { ...target, role: "front" });
  const person = joinCanvas("person", "person", { ...target, role: "participant" });
  await until(() => front.open && person.open, "both join");
  person.draw({ id: "line", x: 0, y: 0, points: [{ x: 0, y: 0 }], color: "red", done: true });
  await until(() => front.shapes().length === 1, "the front sees the line");
  expect(front.shapes()[0]).toMatchObject({ id: "shape:line", type: "draw" });
  front.close();
  person.close();
});
