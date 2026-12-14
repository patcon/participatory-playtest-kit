import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { seatMap } from "@workspace/seat-map/feature";
import type { SeatMapTypes } from "@workspace/seat-map/feature";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/seat-map; this checks the demo's Worker serves its room beside the demo room.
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

test("the demo's Worker serves the seat map's room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: seatMap, session, host, protocol: "ws" } as const;
  const emcee = connectRoom<SeatMapTypes, "emcee">({ ...target, role: "emcee" });
  const person = connectRoom<SeatMapTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  await until(() => emcee.getSnapshot().view?.nodes.length === 1, "the emcee sees the person");
  expect(emcee.getSnapshot().view?.nodes[0]).toMatchObject({ id: "person", present: true });
  expect(emcee.getSnapshot().view?.nodes[0]?.code).toMatch(/^\d{4}$/);
  emcee.close();
  person.close();
});
