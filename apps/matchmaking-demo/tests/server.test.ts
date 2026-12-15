import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { matchmaking } from "@workspace/matchmaking/feature";
import type { MatchmakingTypes } from "@workspace/matchmaking/feature";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/matchmaking; this checks the demo's Worker serves its room beside the demo room.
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

test("the demo's Worker serves the matchmaking room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: matchmaking, session, host, protocol: "ws" } as const;
  const emcee = connectRoom<MatchmakingTypes, "emcee">({ ...target, role: "emcee" });
  const person = connectRoom<MatchmakingTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  await person.act({ type: "ready" });
  await until(
    () => emcee.getSnapshot().view?.participants[0]?.status === "waiting",
    "the emcee sees the person waiting",
  );
  expect(emcee.getSnapshot().view?.participants).toEqual([
    { id: "person", status: "waiting", group: null },
  ]);
  emcee.close();
  person.close();
});
