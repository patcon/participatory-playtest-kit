import { TICK_MS, isSimId } from "simulator";
import type { ConnectSim, SimClock } from "simulator";
import { describe, expect, it } from "vite-plus/test";
import { arrivalsCrowd, readyOnJoin } from "../src/simulation/index.ts";

function noop() {}

describe("readyOnJoin", () => {
  it("taps Ready once, as it joins, and nothing after", () => {
    const act = readyOnJoin(() => 0);
    expect(act(0)).toEqual([{ type: "ready" }]);
    expect(act(100)).toEqual([]);
    expect(act(10_000)).toEqual([]);
  });
});

describe("arrivalsCrowd", () => {
  it("joins as sims and sends the room's act call", () => {
    const sockets: Array<{ id: string; calls: Array<string> }> = [];
    const connect: ConnectSim = (id, { onOpen }) => {
      const socket = { id, calls: [] as Array<string> };
      sockets.push(socket);
      queueMicrotask(onOpen);
      return {
        open: true,
        call: async (method, args = []) => {
          socket.calls.push(`${method} ${JSON.stringify(args)}`);
        },
        close: () => {},
      };
    };
    let tick: () => void = noop;
    let now = 0;
    const clock: SimClock = {
      now: () => now,
      every: (_ms, fn) => {
        tick = fn;
        return () => {};
      },
    };
    const crowd = arrivalsCrowd(connect, { seed: 1, clock });
    crowd.start(3);
    for (now = TICK_MS; now <= 1000; now += TICK_MS) {
      tick();
    }

    expect(sockets.every((s) => isSimId(s.id))).toBe(true);
    expect(sockets.map((s) => s.calls)).toEqual(
      Array.from({ length: 3 }, () => ['act [{"type":"ready"}]']),
    );
    expect(crowd.getState().actions).toBe(3);
  });
});
