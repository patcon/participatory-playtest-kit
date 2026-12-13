import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { isSimId } from "simulator";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import {
  COUNTER_AGENT,
  PARTICIPANT_QUERY,
  answerPing,
  demoSeatQuery,
  parseCounterMessage,
} from "../shared/counter.ts";
import type { CounterApi, CounterState, Participant } from "../shared/counter.ts";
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
  participants?: Array<Participant>;
}

function tapsSeen(seen: Seen): number {
  return (seen.participants ?? []).reduce((sum, participant) => sum + participant.taps, 0);
}

/** An emcee-like connection: it hears the count and the participants. */
function watch(uuid: string) {
  const seen: Seen = {};
  const client = new AgentClient<CounterApi, CounterState>({
    agent: COUNTER_AGENT,
    name: uuid,
    host,
    protocol: "ws",
    onStateUpdate: (state) => (seen.count = state.count),
  });
  client.addEventListener("message", (event: MessageEvent) => {
    const message = parseCounterMessage(event.data);
    if (message?.type === "counter.participants") {
      seen.participants = message.participants;
    }
  });
  return { seen, stub: client.stub, close: () => client.close() };
}

test("N sims tap, then leave: the count matches the taps sent", { timeout: 20_000 }, async () => {
  const uuid = crypto.randomUUID();
  const N = 5;
  const watcher = watch(uuid);
  const crowd = counterCrowd(connectCounter(uuid, { host, protocol: "ws" }));

  crowd.start(N);
  await until(() => watcher.seen.participants?.length === N, `${N} participants`);
  const ids = watcher.seen.participants!.map((participant) => participant.id);
  expect(ids.every(isSimId)).toBe(true);
  expect(ids.toSorted()).toEqual([...crowd.getState().ids].toSorted());

  await until(() => crowd.getState().actions >= 2 * N, "taps");
  await until(() => tapsSeen(watcher.seen) >= 2 * N, "each participant's taps");
  crowd.stop();
  const sent = crowd.getState().actions;

  await until(
    () => watcher.seen.participants?.every((participant) => !participant.connected) === true,
    "no one connected",
  );
  await until(() => watcher.seen.count === sent, `count ${sent}, saw ${watcher.seen.count}`);
  await sleep(500);
  expect(watcher.seen.count).toBe(sent);
  // Those who left stay listed, with their taps, until a reset.
  expect(watcher.seen.participants).toHaveLength(N);
  expect(tapsSeen(watcher.seen)).toBe(sent);
  await watcher.stub.reset();
  await until(() => watcher.seen.participants?.length === 0, "no one listed after reset");
  watcher.close();
});

/** /participate as the session's person, on some device. */
interface Yours {
  yours?: number;
}

function person(uuid: string) {
  const seen: Yours = {};
  const client = new AgentClient<CounterApi, CounterState>({
    agent: COUNTER_AGENT,
    name: uuid,
    host,
    protocol: "ws",
    query: demoSeatQuery("person"),
  });
  client.addEventListener("message", (event: MessageEvent) => {
    const message = parseCounterMessage(event.data);
    if (message?.type === "counter.yours") {
      seen.yours = message.taps;
    }
  });
  return { client, seen };
}

test("your count follows the person across devices, and resets with the count", async () => {
  const uuid = crypto.randomUUID();
  const phone = person(uuid);
  await phone.client.ready;
  await phone.client.stub.increment();
  await phone.client.stub.increment();
  await until(() => phone.seen.yours === 2, "2 on the phone");
  phone.client.close();

  // A swap: /participate now on the desktop, a new connection id with the same seat.
  const watcher = watch(uuid);
  const desktop = person(uuid);
  await until(() => desktop.seen.yours === 2, "2 on the desktop");
  await desktop.client.stub.increment();
  await until(() => desktop.seen.yours === 3, "3 on the desktop");
  // The participant list counts the seat's taps, under the seat, not this connection's.
  await until(() => tapsSeen(watcher.seen) === 3, "the seat's 3 taps in the list");
  expect(watcher.seen.participants?.map((p) => p.id)).toEqual(["person"]);

  await desktop.client.stub.reset();
  await until(() => desktop.seen.yours === 0, "0 after reset");
  await until(() => tapsSeen(watcher.seen) === 0, "no taps after reset");
  desktop.client.close();
  watcher.close();
});

test("reset drops participants that don't answer its ping, and keeps those that do", async () => {
  const uuid = crypto.randomUUID();
  const watcher = watch(uuid);
  const live = new AgentClient<CounterApi, CounterState>({
    agent: COUNTER_AGENT,
    name: uuid,
    host,
    protocol: "ws",
    query: PARTICIPANT_QUERY,
  });
  live.addEventListener("message", (event: MessageEvent) =>
    answerPing(event.data, (message) => live.send(message)),
  );
  let liveClosed = false;
  live.addEventListener("close", () => (liveClosed = true));
  // A connection that never answers, like one whose client is gone but the runtime never saw close.
  const silent = new WebSocket(`ws://${host}/agents/${COUNTER_AGENT}/${uuid}?role=participant`);
  const ids = () => watcher.seen.participants?.map((p) => p.id) ?? [];
  await until(() => ids().length === 2 && ids().includes(live.id), "both participants");

  await watcher.stub.reset();
  await until(() => ids().length === 1, "the silent one dropped");
  expect(ids()).toEqual([live.id]);
  expect(liveClosed).toBe(false);
  live.close();
  silent.close();
  watcher.close();
});
