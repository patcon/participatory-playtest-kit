import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { valenceStatements } from "@workspace/valence-statements/feature";
import { stockedValenceStatements } from "@workspace/valence-statements/stocked";
import type { ValenceStatementsTypes } from "@workspace/valence-statements/feature";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/valence-statements; this checks the demo's Worker serves its room beside the demo room.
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

test("the demo's Worker serves the valence-statements room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: valenceStatements, session, host, protocol: "ws" } as const;
  const emcee = connectRoom<ValenceStatementsTypes, "emcee">({ ...target, role: "emcee" });
  const person = connectRoom<ValenceStatementsTypes, "participant">({
    ...target,
    role: "participant",
    pid: "person",
  });
  person.sample("valence", 0.5);
  await until(
    () => emcee.streams.getSnapshot().get("valence")?.get("person") === 0.5,
    "the emcee sees 0.5",
  );
  expect(emcee.getSnapshot().view?.items).toEqual(stockedValenceStatements.initial.items);
  emcee.close();
  person.close();
});
