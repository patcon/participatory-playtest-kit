import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { arrivals } from "@workspace/arrivals/feature";
import type { ArrivalsTypes } from "@workspace/arrivals/feature";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/arrivals; this checks the demo's Worker serves its room beside the demo room.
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

test("the demo's Worker serves the arrivals room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: arrivals, session, host, protocol: "ws" } as const;
  const emcee = connectRoom<ArrivalsTypes, "emcee">({ ...target, role: "emcee" });
  const person = connectRoom<ArrivalsTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  await person.act({ type: "ready" });
  await until(() => emcee.getSnapshot().view?.count === 1, "the emcee sees 1");
  expect(emcee.getSnapshot().view).toMatchObject({ connected: 1, ready: 1 });
  emcee.close();
  person.close();
});
