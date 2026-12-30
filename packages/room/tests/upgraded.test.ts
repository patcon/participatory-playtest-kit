import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { connectRoom } from "../src/client.ts";
import { until } from "../src/testing.ts";
import { upgraded } from "./worker/upgraded.ts";
import type { UpgradedTypes } from "./worker/upgraded.ts";

// Runs tests/worker, built by the package's test script.
const server = createTestServer({
  root: import.meta.dirname,
  workers: [{ projectDir: "./worker" }],
});
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

test("a room saved before its feature had a setting gets it as it starts, and keeps the rest", async () => {
  const emcee = connectRoom<UpgradedTypes, "emcee">({
    feature: upgraded,
    session: crypto.randomUUID(),
    role: "emcee",
    host,
    protocol: "ws",
  });
  await until(() => emcee.getSnapshot().view !== undefined, "a view");
  expect(emcee.getSnapshot().view).toEqual({ kept: "saved", added: 1 });
  await emcee.act({ added: 2 });
  await until(() => emcee.getSnapshot().view?.added === 2, "the change");
  expect(emcee.getSnapshot().view).toEqual({ kept: "saved", added: 2 });
  emcee.close();
});
