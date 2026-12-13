import { isSimId } from "simulator";
import type { ConnectSim } from "simulator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { TAP_DELAY_MS, counterCrowd } from "../src/simulation/index.ts";

function fakeCounter() {
  const sockets: Array<{
    id: string;
    calls: Array<string>;
    open: boolean;
    closed: boolean;
    onOpen: () => void;
  }> = [];
  const connect: ConnectSim = (id, { onOpen, onClose }) => {
    const socket = { id, calls: [] as Array<string>, open: false, closed: false, onOpen };
    sockets.push(socket);
    return {
      get open() {
        return socket.open;
      },
      call: async (method, args = []) => {
        socket.calls.push(`${method} ${JSON.stringify(args)}`);
      },
      close: () => {
        socket.closed = true;
        socket.open = false;
        onClose();
      },
    };
  };
  const openAll = () => {
    for (const s of sockets) {
      s.open = true;
      s.onOpen();
    }
  };
  return { connect, openAll, sockets };
}

describe("counterCrowd", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("joins as many sims as asked, each with a sim id", () => {
    const counter = fakeCounter();
    counterCrowd(counter.connect).start(3);
    expect(counter.sockets).toHaveLength(3);
    expect(counter.sockets.every((s) => isSimId(s.id))).toBe(true);
  });

  it("has each sim keep tapping increment while open, counting each tap", () => {
    const counter = fakeCounter();
    const crowd = counterCrowd(counter.connect, () => 0);
    crowd.start(2);
    counter.openAll();
    vi.advanceTimersByTime(TAP_DELAY_MS.min * 3);
    expect(counter.sockets.map((s) => s.calls)).toEqual([
      Array(3).fill('act [{"type":"increment"}]'),
      Array(3).fill('act [{"type":"increment"}]'),
    ]);
    expect(crowd.getState()).toMatchObject({ open: 2, actions: 6 });
  });

  it("doesn't tap before its socket opens", () => {
    const counter = fakeCounter();
    const crowd = counterCrowd(counter.connect, () => 0);
    crowd.start(1);
    vi.advanceTimersByTime(TAP_DELAY_MS.min * 3);
    expect(counter.sockets[0].calls).toEqual([]);
    expect(crowd.getState().actions).toBe(0);
  });

  it("closes every sim and stops tapping on stop", () => {
    const counter = fakeCounter();
    const crowd = counterCrowd(counter.connect, () => 0);
    crowd.start(2);
    counter.openAll();
    crowd.stop();
    vi.advanceTimersByTime(10_000);
    expect(counter.sockets.every((s) => s.closed && s.calls.length === 0)).toBe(true);
    expect(crowd.getState()).toEqual({ running: false, ids: [], open: 0, actions: 0 });
  });
});
