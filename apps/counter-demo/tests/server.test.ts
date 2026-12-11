import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { isSimId } from "simulator";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { COUNTER_AGENT, parseParticipants } from "../shared/counter.ts";
import type { CounterState } from "../shared/counter.ts";
import { connectCounter, counterCrowd } from "../src/simulation/index.ts";

// Runs the app's own Worker, built by the package's test script.
const server = createTestServer({ root: import.meta.dirname, workers: [{ projectDir: ".." }] });
let host = "";
beforeAll(async () => {
  host = (await server.listen()).url.host;
});
afterAll(() => server.close());

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function until(done: () => boolean, what: string, ms = 5000): Promise<void> {
  const start = Date.now();
  while (!done()) {
    if (Date.now() - start > ms) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await sleep(20);
  }
}

interface Seen {
  count?: number;
  participants?: Array<string>;
}

/** An emcee-like connection: it hears the count and the participant ids. */
function watch(uuid: string) {
  const seen: Seen = {};
  const client = new AgentClient<unknown, CounterState>({
    agent: COUNTER_AGENT,
    name: uuid,
    host,
    protocol: "ws",
    onStateUpdate: (state) => (seen.count = state.count),
  });
  client.addEventListener("message", (event: MessageEvent) => {
    seen.participants = parseParticipants(event.data) ?? seen.participants;
  });
  return { seen, close: () => client.close() };
}

test("N sims tap, then leave: the count matches the taps sent", { timeout: 20_000 }, async () => {
  const uuid = crypto.randomUUID();
  const N = 5;
  const watcher = watch(uuid);
  const crowd = counterCrowd(connectCounter(uuid, { host, protocol: "ws" }));

  crowd.start(N);
  await until(() => watcher.seen.participants?.length === N, `${N} participants`);
  expect(watcher.seen.participants!.every(isSimId)).toBe(true);
  expect(watcher.seen.participants!.toSorted()).toEqual([...crowd.getState().ids].toSorted());

  await until(() => crowd.getState().actions >= 2 * N, "taps");
  crowd.stop();
  const sent = crowd.getState().actions;

  await until(() => watcher.seen.participants?.length === 0, "no participants");
  await until(() => watcher.seen.count === sent, `count ${sent}, saw ${watcher.seen.count}`);
  await sleep(500);
  expect(watcher.seen.count).toBe(sent);
  watcher.close();
});
