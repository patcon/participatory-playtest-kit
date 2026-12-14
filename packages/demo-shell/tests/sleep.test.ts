import { createTestServer } from "@cloudflare/test-server";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { until } from "./harness.ts";
import { Report } from "./worker/sleep-report.ts";

/**
 * Experiment 2: which storage survives the room sleeping mid-session?
 * One socket stays open across a forced evict with webSockets: "hibernate".
 */
const server = createTestServer({
  root: import.meta.dirname,
  workers: [{ projectDir: "./worker" }],
});
let base: URL;
beforeAll(async () => {
  base = (await server.listen()).url;
});
afterAll(() => server.close());

test("instance fields are lost; Agent state, kv, sql and connection state survive", async () => {
  const url = new URL("/agents/sleep-probe/p", base);
  url.protocol = "ws:";
  const ws = new WebSocket(url.href);
  const replies: Array<Report> = [];
  ws.addEventListener("message", (e) => {
    replies.push(Report.parse(JSON.parse(String(e.data))));
  });
  await until(() => ws.readyState === WebSocket.OPEN, "open");

  ws.send("write");
  await until(() => replies.length === 1, "write reply");
  await server.getWorker().evictDurableObject("SleepProbe", { name: "p", webSockets: "hibernate" });
  ws.send("read");
  await until(() => replies.length === 2, "read reply");

  const [before, after] = replies;
  if (!before || !after) {
    throw new Error("missing replies");
  }
  // the object really restarted
  expect(after.boot).not.toBe(before.boot);
  const stored = { assignment: "swapped", phoneSeen: true };
  const keys = Report.keyof().options.filter((k) => k !== "boot");
  const table = Object.fromEntries(keys.map((k) => [k, { before: before[k], after: after[k] }]));
  expect(table).toEqual({
    "instance field": { before: stored, after: null },
    "Agent setState": { before: stored, after: stored },
    "ctx.storage.kv": { before: stored, after: stored },
    "ctx.storage.sql": { before: stored, after: stored },
    "connection.setState": { before: ["phone"], after: ["phone"] },
  });
  ws.close();
});
