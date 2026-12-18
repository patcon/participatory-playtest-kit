import { describe, expect, it } from "vite-plus/test";
import type { ConnectSim } from "../src/connect.ts";
import { TICK_MS, policyCrowd } from "../src/policy.ts";
import type { SimClock, SimPolicy } from "../src/policy.ts";

/** A clock that only moves when the test says. */
function manualClock() {
  let now = 0;
  const timers = new Set<{ ms: number; fn: () => void; next: number }>();
  const clock: SimClock = {
    now: () => now,
    every: (ms, fn) => {
      const timer = { ms, fn, next: now + ms };
      timers.add(timer);
      return () => timers.delete(timer);
    },
  };
  const advance = (ms: number) => {
    const end = now + ms;
    while (true) {
      const due = [...timers]
        .filter((timer) => timer.next <= end)
        .toSorted((a, b) => a.next - b.next)[0];
      if (!due) {
        break;
      }
      now = due.next;
      due.next += due.ms;
      due.fn();
    }
    now = end;
  };
  return { clock, advance, timers };
}

function fakeSockets() {
  const sockets: Array<{ id: string; open: boolean; sent: Array<unknown>; onOpen: () => void }> =
    [];
  const connect: ConnectSim = (id, { onOpen, onClose }) => {
    const socket = { id, open: false, sent: [] as Array<unknown>, onOpen };
    sockets.push(socket);
    return {
      get open() {
        return socket.open;
      },
      call: async (_method, args = []) => {
        socket.sent.push(args[0]);
      },
      send: (message) => {
        socket.sent.push(message);
      },
      close: () => {
        socket.open = false;
        onClose();
      },
    };
  };
  const openAll = () => {
    for (const socket of sockets) {
      socket.open = true;
      socket.onOpen();
    }
  };
  return { connect, sockets, openAll };
}

/** Acts once a second, saying when, plus a random draw so seeds can be told apart. */
const everySecond: SimPolicy<string> = (random) => {
  let next = 1000;
  return {
    act: (t) => {
      if (t < next) {
        return [];
      }
      next += 1000;
      return [`${t}:${random().toFixed(3)}`];
    },
  };
};

function run(seed: number, ms: number) {
  const time = manualClock();
  const net = fakeSockets();
  const crowd = policyCrowd({
    connect: net.connect,
    policy: everySecond,
    send: (socket, action) => socket.call("act", [action]),
    seed,
    clock: time.clock,
  });
  crowd.start(2);
  net.openAll();
  time.advance(ms);
  return { crowd, net, time };
}

/** What each sim sent in 3 s of a run seeded with `seed`. */
function sentBy(seed: number) {
  return run(seed, 3000).net.sockets.map((s) => s.sent);
}

/** Says the crowd's clock at each tick. */
const clockReader: SimPolicy<number> = () => ({ act: (_t, crowdMs) => [crowdMs] });

/** An arrival time in [0, 5 s), drawn first. */
const arrivalMs = (random: () => number) => Math.floor(random() * 5000);
/** Joins at its arrival time, `arriveAt` of its random, and says that time once it comes. */
const arriveOnce =
  (arriveAt: (random: () => number) => number = arrivalMs): SimPolicy<number> =>
  (random) => {
    const at = arriveAt(random);
    let done = false;
    return {
      joinAtMs: at,
      act: (t) => {
        if (done || t < at) {
          return [];
        }
        done = true;
        return [at];
      },
    };
  };

/** Four sims joining at `arrivalMs`, stepped one tick at a time to 6 s, opening `openAfterMs` after each connects. */
function joining(seed: number, openAfterMs = 0) {
  const time = manualClock();
  const net = fakeSockets();
  const joinedAt = new Map<string, number>();
  const crowd = policyCrowd({
    connect: (id, handlers) => {
      joinedAt.set(id, time.clock.now());
      return net.connect(id, handlers);
    },
    policy: arriveOnce(),
    send: (socket, action) => socket.call("act", [action]),
    seed,
    clock: time.clock,
  });
  crowd.start(4);
  const socketsAtStart = net.sockets.length;
  const sentBeforeOpen: Array<unknown> = [];
  for (let t = 0; t < 6000; t += TICK_MS) {
    time.advance(TICK_MS);
    for (const socket of net.sockets) {
      if (!socket.open) {
        sentBeforeOpen.push(...socket.sent);
        if (time.clock.now() >= joinedAt.get(socket.id)! + openAfterMs) {
          socket.open = true;
          socket.onOpen();
        }
      }
    }
  }
  return { crowd, net, joinedAt, socketsAtStart, sentBeforeOpen };
}

/** When each sim of a `joining` run connected, in the order they connected. */
function joinTimes(seed: number) {
  return [...joining(seed).joinedAt.values()];
}

/** A crowd of `clockReader`s on a clock the test steps. */
function reading() {
  const time = manualClock();
  const net = fakeSockets();
  const crowd = policyCrowd({
    connect: net.connect,
    policy: clockReader,
    send: (socket, action) => socket.call("act", [action]),
    clock: time.clock,
  });
  return { crowd, net, time };
}

describe("policyCrowd", () => {
  it("sends each open sim's actions as time passes, counting each", () => {
    const { crowd, net } = run(1, 3000);
    expect(net.sockets.map((s) => s.sent.length)).toEqual([3, 3]);
    expect(crowd.getState()).toMatchObject({ open: 2, actions: 6 });
  });

  it("runs the same for the same seed, and differently for another", () => {
    expect(sentBy(1)).toEqual(sentBy(1));
    expect(sentBy(1)).not.toEqual(sentBy(2));
  });

  it("tells each sim's policy that sim's id", () => {
    const time = manualClock();
    const net = fakeSockets();
    const crowd = policyCrowd<string>({
      connect: net.connect,
      policy: (_random, id) => {
        let said = false;
        return {
          act: () => {
            if (said) {
              return [];
            }
            said = true;
            return [id];
          },
        };
      },
      send: (socket, action) => socket.call("act", [action]),
      clock: time.clock,
    });
    crowd.start(3);
    net.openAll();
    time.advance(TICK_MS);
    expect(net.sockets.map((s) => s.sent)).toEqual(net.sockets.map((s) => [s.id]));
    expect(crowd.getState().ids).toEqual(net.sockets.map((s) => s.id));
  });

  it("doesn't act before a sim's socket opens", () => {
    const time = manualClock();
    const net = fakeSockets();
    const crowd = policyCrowd({
      connect: net.connect,
      policy: everySecond,
      send: (socket, action) => socket.call("act", [action]),
      clock: time.clock,
    });
    crowd.start(1);
    time.advance(5000);
    expect(net.sockets[0].sent).toEqual([]);
    expect(crowd.getState().actions).toBe(0);
  });

  it("runs one timer for the whole crowd, and none once stopped", () => {
    const { crowd, net, time } = run(1, TICK_MS);
    expect(time.timers.size).toBe(1);
    crowd.stop();
    expect(time.timers.size).toBe(0);
    time.advance(5000);
    expect(net.sockets.every((s) => s.sent.length === 0 && !s.open)).toBe(true);
  });

  describe("crowdMs", () => {
    it("is the same for every sim, counted from the crowd's first, however late a sim joined", () => {
      const { crowd, net, time } = reading();
      crowd.start(1);
      net.openAll();
      time.advance(1000);
      crowd.resize(2);
      net.openAll();
      time.advance(TICK_MS);
      const [first, second] = net.sockets.map((s) => s.sent.at(-1));
      expect(first).toBe(1000 + TICK_MS);
      expect(second).toBe(first);
    });

    it("starts again once the crowd has emptied", () => {
      const { crowd, net, time } = reading();
      crowd.start(1);
      net.openAll();
      time.advance(2000);
      crowd.stop();
      time.advance(5000);
      crowd.start(1);
      net.openAll();
      time.advance(TICK_MS);
      expect(net.sockets.at(-1)?.sent).toEqual([TICK_MS]);
    });
  });

  describe("joinAtMs", () => {
    it("opens each sim's socket on the first tick at or past its join time, not at start", () => {
      const { net, joinedAt, socketsAtStart } = joining(3);
      expect(socketsAtStart).toBe(0);
      expect(net.sockets).toHaveLength(4);
      for (const socket of net.sockets) {
        const at = Number(socket.sent[0]);
        expect(joinedAt.get(socket.id)).toBeGreaterThanOrEqual(at);
        expect(joinedAt.get(socket.id)).toBeLessThan(at + TICK_MS);
      }
    });

    it("acts only once the socket is open", () => {
      const { net, crowd, sentBeforeOpen } = joining(3, 700);
      expect(sentBeforeOpen).toEqual([]);
      expect(net.sockets.every((s) => s.sent.length === 1)).toBe(true);
      expect(crowd.getState()).toMatchObject({ open: 4, actions: 4 });
    });

    it("joins at the same times for the same seed, and at other times for another", () => {
      expect(joinTimes(3)).toEqual(joinTimes(3));
      expect(joinTimes(3)).not.toEqual(joinTimes(4));
    });

    it("leaves a sim that hasn't joined unconnected when stopped", () => {
      const time = manualClock();
      const net = fakeSockets();
      const crowd = policyCrowd({
        connect: net.connect,
        policy: arriveOnce(() => 1000),
        send: (socket, action) => socket.call("act", [action]),
        clock: time.clock,
      });
      crowd.start(2);
      time.advance(500);
      crowd.stop();
      time.advance(5000);
      expect(net.sockets).toEqual([]);
      expect(time.timers.size).toBe(0);
    });
  });
});
