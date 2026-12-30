import { createTestServer } from "@cloudflare/test-server";
import { connectRoom } from "@workspace/room/client";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { valenceWatchParty } from "@workspace/valence-watch-party/feature";
import type { ValenceWatchPartyTypes } from "@workspace/valence-watch-party/feature";
import { until } from "@workspace/room/testing";

// Runs the app's own Worker, built by the package's test script. The feature's own behaviour is
// tested in packages/features/valence-watch-party; this checks the app's Worker serves its room.
const server = createTestServer({ root: import.meta.dirname, workers: [{ projectDir: ".." }] });
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

test("the app's Worker serves the valence watch party's room", async () => {
  const session = crypto.randomUUID();
  const target = { feature: valenceWatchParty, session, host, protocol: "ws" } as const;
  const front = connectRoom<ValenceWatchPartyTypes, "front">({ ...target, role: "front" });
  const person = connectRoom<ValenceWatchPartyTypes, "participant">({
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
