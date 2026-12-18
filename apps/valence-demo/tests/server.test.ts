import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { counter } from "@workspace/valence/feature";
import type { CounterTypes } from "@workspace/valence/feature";

// Runs the app's own Worker, built by the package's test script. The counter's own behaviour is
// tested in packages/features/valence; this checks the demo's Worker serves its room beside the demo room.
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

test("the demo's Worker serves the counter's room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: counter, session, host, protocol: "ws" } as const;
  const emcee = connectRoom<CounterTypes, "emcee">({ ...target, role: "emcee" });
  const person = connectRoom<CounterTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  await person.act({ type: "increment" });
  await until(() => emcee.getSnapshot().view?.count === 1, "the emcee sees 1");
  expect(emcee.getSnapshot().view?.participants).toEqual([
    { id: "person", taps: 1, connected: true },
  ]);
  emcee.close();
  person.close();
});
