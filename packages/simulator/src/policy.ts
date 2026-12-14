import type { ConnectSim, SimSocket } from "./connect.ts";
import { SimCrowd } from "./crowd.ts";

/**
 * How one sim behaves: given its own seeded `random`, a function from the time since it joined
 * (ms) to the actions it takes at that tick. Each feature writes its own; it never sees a socket
 * or a timer, so a test can run it on made-up times.
 */
export type SimPolicy<A> = (random: () => number) => (tMs: number) => ReadonlyArray<A>;

/** Time and one repeating timer, swappable so tests step time by hand. */
export interface SimClock {
  now: () => number;
  /** Calls `fn` every `ms` until the returned function is called. */
  every: (ms: number, fn: () => void) => () => void;
}

export const realClock: SimClock = {
  now: () => Date.now(),
  every: (ms, fn) => {
    const timer = setInterval(fn, ms);
    return () => clearInterval(timer);
  },
};

/** A seeded random number generator (mulberry32): the same seed gives the same numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** How often sims are asked what they do. Finer than any policy needs, coarse enough for 50 sims in a tab. */
export const TICK_MS = 100;

export interface PolicyCrowdOptions<A> {
  connect: ConnectSim;
  policy: SimPolicy<A>;
  /** Sends one action on a sim's socket. */
  send: (socket: SimSocket, action: A) => Promise<void>;
  /** Answers what the room sends, such as a ping. */
  onMessage?: Parameters<ConnectSim>[1]["onMessage"];
  /** Same seed, same sims: each sim's random comes from it in join order. Random by default. */
  seed?: number;
  clock?: SimClock;
}

/**
 * A crowd whose sims follow `policy`, all on one timer. A sim acts only while its socket is
 * open, so every action counted reaches the room; one whose socket isn't open yet acts at its
 * first open tick.
 */
export function policyCrowd<A>({
  connect,
  policy,
  send,
  onMessage,
  seed = Math.floor(Math.random() * 2 ** 32),
  clock = realClock,
}: PolicyCrowdOptions<A>): SimCrowd {
  const seeds = seededRandom(seed);
  const live = new Set<{
    socket: SimSocket;
    act: (tMs: number) => ReadonlyArray<A>;
    joined: number;
    acted: () => void;
  }>();
  let cancel: (() => void) | undefined;
  const tick = () => {
    const now = clock.now();
    for (const sim of live) {
      if (!sim.socket.open) {
        continue;
      }
      for (const action of sim.act(now - sim.joined)) {
        // close() rejects calls still awaiting a reply; the action already reached the room.
        send(sim.socket, action).catch(() => {});
        sim.acted();
      }
    }
  };
  return new SimCrowd((id, events) => {
    const socket = connect(id, { onOpen: events.opened, onClose: events.closed, onMessage });
    const sim = {
      socket,
      act: policy(seededRandom(Math.floor(seeds() * 2 ** 32))),
      joined: clock.now(),
      acted: events.acted,
    };
    live.add(sim);
    cancel ??= clock.every(TICK_MS, tick);
    return {
      dispose: () => {
        live.delete(sim);
        if (live.size === 0) {
          cancel?.();
          cancel = undefined;
        }
        socket.close();
      },
    };
  });
}
