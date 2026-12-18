import { TICK_MS, isSimId } from "@workspace/simulator";
import type { ConnectSim, SimClock } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { roomCrowd } from "@workspace/room/sims";
import { TAP_DELAY_MS, tapper } from "../src/simulation/index.ts";

/** When a tapper with these random draws taps, checked every 100 ms for `ms`. */
function tapTimes(random: () => number, ms: number): Array<number> {
  const { act } = tapper(random, "sim");
  const times: Array<number> = [];
  for (let t = 0; t <= ms; t += 100) {
    if (act(t, t).length > 0) {
      times.push(t);
    }
  }
  return times;
}

function noop() {}

describe("tapper", () => {
  it("taps once each wait, the waits running from the shortest to the longest", () => {
    expect(tapTimes(() => 0, 2000)).toEqual([400, 800, 1200, 1600, 2000]);
    expect(tapTimes(() => 0.9999, 6000)).toEqual([3000, 6000]);
  });

  it("taps +1, and nothing between taps", () => {
    const { act } = tapper(() => 0, "sim");
    expect(act(399, 399)).toEqual([]);
    expect(act(400, 400)).toEqual([{ type: "increment" }]);
    expect(act(401, 401)).toEqual([]);
  });

  it("never waits outside its range", () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16_807) % 2_147_483_647) - 1) / 2_147_483_646;
    const times = tapTimes(random, 60_000);
    const waits = times.map((t, i) => t - (times[i - 1] ?? 0));
    expect(waits.every((w) => w >= TAP_DELAY_MS.min && w <= TAP_DELAY_MS.max + 100)).toBe(true);
  });
});

describe("roomCrowd", () => {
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
        send: () => {},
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
    const crowd = roomCrowd({ connect, policy: tapper, seed: 1, clock });
    crowd.start(3);
    for (now = TICK_MS; now <= 10_000; now += TICK_MS) {
      tick();
    }

    expect(sockets.every((s) => isSimId(s.id))).toBe(true);
    expect(sockets.every((s) => s.calls.length > 0)).toBe(true);
    expect(new Set(sockets.flatMap((s) => s.calls))).toEqual(
      new Set(['act [{"type":"increment"}]']),
    );
    expect(crowd.getState().actions).toBe(sockets.flatMap((s) => s.calls).length);
  });
});
