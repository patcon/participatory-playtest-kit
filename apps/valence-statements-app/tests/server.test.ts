import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { valenceStatements } from "@workspace/valence-statements/feature";
import type { ValenceStatementsTypes } from "@workspace/valence-statements/feature";
import { until } from "@workspace/room/testing";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/valence-statements; this checks the app's Worker serves its room.
const server = createTestServer({ root: import.meta.dirname, workers: [{ projectDir: ".." }] });
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

test("the app's Worker serves the valence-statements room", async () => {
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
  expect(emcee.getSnapshot().view?.items).toHaveLength(0);
  emcee.close();
  person.close();
});
