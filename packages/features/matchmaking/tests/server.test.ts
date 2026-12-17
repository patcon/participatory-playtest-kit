import { createTestServer } from "@cloudflare/test-server";
import { AgentClient } from "agents/client";
import { connectRoom } from "@workspace/room/client";
import { connectSims } from "@workspace/room/sims";
import type { RoomConnection } from "@workspace/room/client";
import type { Role } from "@workspace/room";
import { isSimId } from "@workspace/simulator";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { matchmaking } from "../src/feature.ts";
import type { EmceeAction, MatchmakingTypes, ParticipantStatus } from "../src/feature.ts";
import { TAP_DELAY_MS, matchmakingCrowd } from "../src/simulation/index.ts";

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

function screen<R extends Role>(
  uuid: string,
  role: R,
  pid?: string,
): RoomConnection<MatchmakingTypes, R> {
  return connectRoom<MatchmakingTypes, R>({
    feature: matchmaking,
    session: uuid,
    role,
    pid,
    host,
    protocol: "ws",
  });
}

function emceeOf(uuid: string) {
  const room = screen(uuid, "emcee");
  return {
    seen: () => room.getSnapshot().view,
    act: (action: EmceeAction) => room.act(action),
    close: room.close,
  };
}

function phone(uuid: string, pid: string) {
  const room = screen(uuid, "participant", pid);
  return {
    me: () => room.getSnapshot().view?.me,
    /** This phone's group, once it's in one. */
    grouped: () => {
      const me = room.getSnapshot().view?.me;
      return me && "cue" in me ? me : undefined;
    },
    ready: () => room.act({ type: "ready" }),
    found: (found: boolean) => room.act({ type: "found", found }),
    close: room.close,
  };
}

const pairs: EmceeAction = {
  type: "config",
  config: { ...DEFAULT_CONFIG, grouping: { by: "groupSize", fit: "smart", groupSize: 2 } },
};

test("a round over real sockets: matched in pairs, found counted, moved on and back to the lobby", async () => {
  const uuid = crypto.randomUUID();
  const emcee = emceeOf(uuid);
  const phones = ["a", "b", "c", "d"].map((pid) => phone(uuid, pid));
  await emcee.act(pairs);
  await Promise.all(phones.map((p) => p.ready()));
  await until(() => emcee.seen()?.participants.length === 4, "4 ready");

  await emcee.act({ type: "start", seed: 1 });
  await until(() => phones.every((p) => p.me()?.status === "matched"), "everyone matched");
  const cues = phones.map((p) => JSON.stringify(p.grouped()?.cue));
  expect(new Set(cues).size).toBe(2);

  await phones[0].found(true);
  const partner = phones.find((p, i) => i > 0 && cues[i] === cues[0])!;
  await until(() => partner.grouped()?.group.found === 1, "the partner sees 1 found");
  expect(phones[0].me()?.status).toBe("found");

  await emcee.act({ type: "moveOn" });
  await until(() => phones.every((p) => p.me()?.status === "activity"), "everyone in the activity");
  await emcee.act({ type: "moveOn" });
  await until(() => phones.every((p) => p.me()?.status === "waiting"), "everyone waiting");
  expect(emcee.seen()).toMatchObject({ phase: "lobby", round: 1 });
  for (const p of phones) {
    p.close();
  }
  emcee.close();
});

test("a phone that reloads mid-round comes back to the same group and cue", async () => {
  const uuid = crypto.randomUUID();
  const emcee = emceeOf(uuid);
  const phones = ["a", "b", "c", "d"].map((pid) => phone(uuid, pid));
  await emcee.act(pairs);
  await Promise.all(phones.map((p) => p.ready()));
  await until(() => emcee.seen()?.participants.length === 4, "4 ready");
  await emcee.act({ type: "start", seed: 2 });
  await until(() => phones[0].me()?.status === "matched", "a matched");
  const before = phones[0].me();
  const groupBefore = emcee.seen()?.participants.find((p) => p.id === "a")?.group;

  phones[0].close();
  await until(() => emcee.seen()?.participants.length === 3, "a gone from the counts");
  const reloaded = phone(uuid, "a");
  await until(() => reloaded.me()?.status === "matched", "a back");
  expect(reloaded.me()).toEqual(before);
  expect(emcee.seen()?.participants.find((p) => p.id === "a")?.group).toBe(groupBefore);
  reloaded.close();
  for (const p of phones.slice(1)) {
    p.close();
  }
  emcee.close();
});

test(
  "20 sims ready themselves, are matched, and all tick Found them",
  { timeout: 30_000 },
  async () => {
    const uuid = crypto.randomUUID();
    const emcee = emceeOf(uuid);
    const status = (id: string): ParticipantStatus | undefined =>
      emcee.seen()?.participants.find((p) => p.id === id)?.status;
    const crowd = matchmakingCrowd(
      connectSims(matchmaking, uuid, { host, protocol: "ws" }),
      { statusOf: status, takeTap: () => false },
      { seed: 1 },
    );
    crowd.start(20);
    await until(
      () => emcee.seen()?.participants.filter((p) => p.status === "waiting").length === 20,
      "20 waiting",
    );
    expect(emcee.seen()?.participants.every((p) => isSimId(p.id))).toBe(true);

    await emcee.act({ type: "start", seed: 3 });
    await until(() => emcee.seen()?.phase === "round", "a round");
    expect(emcee.seen()?.groups.map((g) => g.size)).toEqual([3, 3, 3, 3, 3, 3, 2]);
    await until(
      () => emcee.seen()?.participants.every((p) => p.status === "found") === true,
      "everyone found",
      TAP_DELAY_MS.max + 3000,
    );

    crowd.resize(19);
    await until(() => emcee.seen()?.participants.length === 19, "one sim gone, the rest kept");
    expect(emcee.seen()?.groups.reduce((sum, g) => sum + g.size, 0)).toBe(19);
    crowd.stop();
    emcee.close();
  },
);

test("a participant can't run the round, and the front can't act at all", async () => {
  const uuid = crypto.randomUUID();
  const stray = (role: Role, pid?: string) =>
    new AgentClient({
      agent: matchmaking.name,
      name: uuid,
      host,
      protocol: "ws",
      query: pid === undefined ? { role } : { role, pid },
    });
  const p = stray("participant", "a");
  await expect(p.call("act", [{ type: "reset" }])).rejects.toThrow(/participant action/);
  const front = stray("front");
  await expect(front.call("act", [{ type: "reset" }])).rejects.toThrow(/can't act/);
  p.close();
  front.close();
});
