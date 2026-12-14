import { TICK_MS, isSimId } from "simulator";
import type { ConnectSim, SimClock } from "simulator";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_PLAN, arrivalsCrowd, readyOnArrival } from "../src/simulation/index.ts";
import type { SimPlan } from "../src/simulation/index.ts";

function noop() {}

function sorted(times: Array<number>) {
  return times.toSorted((a, b) => a - b);
}

describe("readyOnArrival", () => {
  it("taps Ready once, at its arrival time in the window, and nothing after", () => {
    // Spread puts a draw of 0.5 halfway through the window.
    const act = readyOnArrival({ ...DEFAULT_PLAN, shape: "spread", durationMs: 20_000 })(() => 0.5);
    expect(act(0)).toEqual([]);
    expect(act(9999)).toEqual([]);
    expect(act(10_000)).toEqual([{ type: "ready" }]);
    expect(act(10_100)).toEqual([]);
    expect(act(60_000)).toEqual([]);
  });
});

/** A run of `plan` stepped tick by tick to its end, with sockets that open as they connect. */
function run(plan: SimPlan) {
  const sockets: Array<{
    id: string;
    connectedAt: number;
    calls: Array<string>;
    at: Array<number>;
  }> = [];
  let now = 0;
  const connect: ConnectSim = (id, { onOpen }) => {
    const socket = { id, connectedAt: now, calls: [] as Array<string>, at: [] as Array<number> };
    sockets.push(socket);
    queueMicrotask(onOpen);
    return {
      open: true,
      call: async (method, args = []) => {
        socket.calls.push(`${method} ${JSON.stringify(args)}`);
        socket.at.push(now);
      },
      close: () => {},
    };
  };
  let tick: () => void = noop;
  const clock: SimClock = {
    now: () => now,
    every: (_ms, fn) => {
      tick = fn;
      return () => {};
    },
  };
  const crowd = arrivalsCrowd(connect, () => plan, { seed: 1, clock });
  crowd.start(plan.people);
  const atStart = sockets.length;
  for (now = TICK_MS; now <= plan.durationMs + TICK_MS; now += TICK_MS) {
    tick();
  }
  return { crowd, sockets, atStart };
}

describe("arrivalsCrowd", () => {
  it("under ready, connects every sim at start, each tapping Ready once within the window", () => {
    const { crowd, sockets, atStart } = run({ ...DEFAULT_PLAN, people: 5, source: "ready" });
    expect(atStart).toBe(5);
    expect(sockets.every((s) => isSimId(s.id))).toBe(true);
    expect(sockets.map((s) => s.calls)).toEqual(
      Array.from({ length: 5 }, () => ['act [{"type":"ready"}]']),
    );
    const readyAt = sockets.map((s) => s.at[0]);
    expect(new Set(readyAt).size).toBeGreaterThan(1);
    expect(readyAt.every((t) => t > 0 && t <= DEFAULT_PLAN.durationMs + TICK_MS)).toBe(true);
    expect(crowd.getState().actions).toBe(5);
  });

  it("under connected, opens each sim's socket at its arrival time, tapping Ready as it joins", () => {
    const plan: SimPlan = { ...DEFAULT_PLAN, people: 5, source: "connected" };
    const { sockets, atStart } = run(plan);
    expect(atStart).toBe(0);
    expect(sockets).toHaveLength(5);
    expect(new Set(sockets.map((s) => s.connectedAt)).size).toBeGreaterThan(1);
    for (const socket of sockets) {
      expect(socket.connectedAt).toBeLessThanOrEqual(plan.durationMs + TICK_MS);
      // The policy's arrival time is the join time, and these sockets open at once, so Ready goes as it joins.
      expect(socket.at).toEqual([socket.connectedAt]);
    }
  });

  it("arrives at the same times under either source, for the same seed", () => {
    const readyAt = run({ ...DEFAULT_PLAN, source: "ready" }).sockets.map((s) => s.at[0]);
    // Sockets connect in arrival order here, so compare the times, not who had which.
    const joinedAt = run({ ...DEFAULT_PLAN, source: "connected" }).sockets.map(
      (s) => s.connectedAt,
    );
    expect(sorted(joinedAt)).toEqual(sorted(readyAt));
  });
});
