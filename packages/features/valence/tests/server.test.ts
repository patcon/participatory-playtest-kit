import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom } from "@workspace/room/client";
import { connectSims, roomCrowd } from "@workspace/room/sims";
import type { RoomConnection } from "@workspace/room/client";
import type { Role } from "@workspace/room";
import { isSimId } from "@workspace/simulator";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { counter } from "../src/feature.ts";
import type { CounterTypes, Participant } from "../src/feature.ts";
import { TAP_DELAY_MS, tapper } from "../src/simulation/index.ts";

// Runs tests/worker, the feature's room alone, built by the package's test script.
const server = createTestServer({
  root: import.meta.dirname,
  workers: [{ projectDir: "./worker" }],
});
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

function tapsSeen(participants: ReadonlyArray<Participant> | undefined): number {
  return (participants ?? []).reduce((sum, participant) => sum + participant.taps, 0);
}

function screen<R extends Role>(
  uuid: string,
  role: R,
  pid?: string,
): RoomConnection<CounterTypes, R> {
  return connectRoom<CounterTypes, R>({
    feature: counter,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
}

/** The emcee: it hears the count and the participants, and can reset. */
function watch(uuid: string) {
  const room = screen(uuid, "emcee");
  return {
    seen: () => room.getSnapshot().view,
    reset: () => room.act({ type: "reset" }),
    close: room.close,
  };
}

test("N sims tap, then leave: the count matches the taps sent", { timeout: 20_000 }, async () => {
  const uuid = crypto.randomUUID();
  const N = 5;
  const watcher = watch(uuid);
  const crowd = roomCrowd({
    connect: connectSims(counter, uuid, { host, protocol: "ws" }),
    policy: tapper,
    seed: 1,
  });

  crowd.start(N);
  await until(() => watcher.seen()?.participants?.length === N, `${N} participants`);
  const ids = watcher.seen()!.participants.map((participant) => participant.id);
  expect(ids.every(isSimId)).toBe(true);
  expect(ids.toSorted()).toEqual([...crowd.getState().ids].toSorted());

  // Two taps each can take two of the longest waits; a shorter deadline fails now and then.
  await until(() => crowd.getState().actions >= 2 * N, "taps", 2 * TAP_DELAY_MS.max + 2000);
  await until(() => tapsSeen(watcher.seen()?.participants) >= 2 * N, "each participant's taps");
  crowd.stop();
  const sent = crowd.getState().actions;

  await until(
    () => watcher.seen()?.participants?.every((participant) => !participant.connected) === true,
    "no one connected",
  );
  await until(() => watcher.seen()?.count === sent, `count ${sent}, saw ${watcher.seen()?.count}`);
  await sleep(500);
  expect(watcher.seen()?.count).toBe(sent);
  // Those who left stay listed, with their taps, until a reset.
  expect(watcher.seen()?.participants).toHaveLength(N);
  expect(tapsSeen(watcher.seen()?.participants)).toBe(sent);
  await watcher.reset();
  await until(() => watcher.seen()?.participants?.length === 0, "no one listed after reset");
  watcher.close();
});

/** /participate as one person, on whichever device holds their pid. */
const PERSON = "person";

function person(uuid: string) {
  const room = screen(uuid, "participant", PERSON);
  return {
    yours: () => room.getSnapshot().view?.taps,
    increment: () => room.act({ type: "increment" }),
    close: room.close,
  };
}

test("your count follows the person across devices, and resets with the count", async () => {
  const uuid = crypto.randomUUID();
  const phone = person(uuid);
  await phone.increment();
  await phone.increment();
  await until(() => phone.yours() === 2, "2 on the phone");
  phone.close();

  // A swap: /participate now on the desktop, a new connection with the same pid.
  const watcher = watch(uuid);
  const desktop = person(uuid);
  await until(() => desktop.yours() === 2, "2 on the desktop");
  await desktop.increment();
  await until(() => desktop.yours() === 3, "3 on the desktop");
  // The participant list counts the person's taps, under their pid, not this connection's.
  await until(
    () => tapsSeen(watcher.seen()?.participants) === 3,
    "the person's 3 taps in the list",
  );
  expect(watcher.seen()?.participants.map((p) => p.id)).toEqual([PERSON]);

  await watcher.reset();
  await until(() => desktop.yours() === 0, "0 after reset");
  await until(() => tapsSeen(watcher.seen()?.participants) === 0, "no taps after reset");
  desktop.close();
  watcher.close();
});

test("a participant can't reset, and the front can't act at all", async () => {
  const uuid = crypto.randomUUID();
  // Untyped clients, as a stray page could be: the room checks each action against the role.
  const stray = (role: Role, pid?: string) =>
    new AgentClient({
      agent: counter.name,
      name: uuid,
      host,
      protocol: "ws",
      query: pid === undefined ? { role } : { role, pid },
    });
  const phone = stray("participant", PERSON);
  await phone.call("act", [{ type: "increment" }]);
  const front = screen(uuid, "front");
  await until(() => front.getSnapshot().view?.count === 1, "the front sees 1");
  await expect(phone.call("act", [{ type: "reset" }])).rejects.toThrow(/participant action/);
  const frontAsClient = stray("front");
  await expect(frontAsClient.call("act", [{ type: "reset" }])).rejects.toThrow(/can't act/);
  expect(front.getSnapshot().view?.count).toBe(1);
  phone.close();
  frontAsClient.close();
  front.close();
});

test("reset drops participants that don't answer its ping, and keeps those that do", async () => {
  const uuid = crypto.randomUUID();
  const watcher = watch(uuid);
  const live = screen(uuid, "participant", "live");
  // A connection that never answers, like one whose client is gone but the runtime never saw close.
  const silent = new WebSocket(`ws://${host}/agents/${counter.name}/${uuid}?role=participant`);
  const ids = () => watcher.seen()?.participants.map((p) => p.id) ?? [];
  await until(() => ids().length === 2 && ids().includes("live"), "both participants");

  await watcher.reset();
  await until(() => ids().length === 1, "the silent one dropped");
  expect(ids()).toEqual(["live"]);
  expect(live.getSnapshot().status).toBe("open");
  live.close();
  silent.close();
  watcher.close();
});
