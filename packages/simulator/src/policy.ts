import type { ConnectSim, SimSocket } from "./connect.ts";
import { seededRng } from "@workspace/datasets";
import { SimCrowd } from "./crowd.ts";

/**
 * How one sim behaves, given its own seeded `random` and its connection id: when its socket opens, in ms after it was
 * added to the crowd (at once if unset, or for 0 or less; otherwise on the first tick at or past
 * it), and `act`, a function from the time since it was added (ms) to the actions it takes at
 * that tick. `act` also gets the crowd's clock, `crowdMs`: the time since the crowd's first sim was
 * added, the same for every sim, so sims can share a timeline (such as moments everyone reacts to).
 * Each feature writes its own; it never sees a socket or a timer, so a test can run it on made-up
 * times.
 */
export type SimPolicy<A> = (
  random: () => number,
  id: string,
) => {
  joinAtMs?: number;
  act: (tMs: number, crowdMs: number) => ReadonlyArray<A>;
};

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

/** How often sims are asked what they do. Finer than any policy needs, coarse enough for 50 sims in a tab. */
export const TICK_MS = 100;

export interface PolicyCrowdOptions<A> {
  connect: ConnectSim;
  policy: SimPolicy<A>;
  /** Sends one action on a sim's socket. */
  send: (socket: SimSocket, action: A) => Promise<void>;
  /** Answers what the room sends, such as a ping. */
  onMessage?: Parameters<ConnectSim>[1]["onMessage"];
  /** Same seed, same sims: each sim's random comes from it in the order sims are added. Random by default. */
  seed?: number;
  clock?: SimClock;
}

/**
 * A crowd whose sims follow `policy`, all on one timer. A sim acts only while its socket is
 * open, so every action counted reaches the room; one whose socket isn't open yet acts at its
 * first open tick. A policy's `joinAtMs` opens its sim's socket at that time rather than at start.
 * The crowd's clock starts with its first sim and starts again once every sim is gone.
 */
export function policyCrowd<A>({
  connect,
  policy,
  send,
  onMessage,
  seed = Math.floor(Math.random() * 2 ** 32),
  clock = realClock,
}: PolicyCrowdOptions<A>): SimCrowd {
  const seeds = seededRng(seed);
  const live = new Set<{
    /** Unset until the sim joins. */
    socket: SimSocket | undefined;
    join: () => SimSocket;
    joinAt: number;
    act: (tMs: number, crowdMs: number) => ReadonlyArray<A>;
    added: number;
    acted: () => void;
  }>();
  let cancel: (() => void) | undefined;
  /** When the crowd's first sim was added; unset while it has none. */
  let began: number | undefined;
  const tick = () => {
    const now = clock.now();
    const crowdMs = now - (began ?? now);
    for (const sim of live) {
      const tMs = now - sim.added;
      if (sim.socket === undefined && tMs >= sim.joinAt) {
        sim.socket = sim.join();
      }
      if (!sim.socket?.open) {
        continue;
      }
      for (const action of sim.act(tMs, crowdMs)) {
        // close() rejects calls still awaiting a reply; the action already reached the room.
        send(sim.socket, action).catch(() => {});
        sim.acted();
      }
    }
  };
  return new SimCrowd((id, events) => {
    const simSeed = Math.floor(seeds() * 2 ** 32);
    const join = () => connect(id, { onOpen: events.opened, onClose: events.closed, onMessage });
    const { joinAtMs = 0, act } = policy(seededRng(simSeed), id);
    const sim = {
      socket: joinAtMs > 0 ? undefined : join(),
      join,
      joinAt: joinAtMs,
      act,
      added: clock.now(),
      acted: events.acted,
    };
    live.add(sim);
    began ??= sim.added;
    cancel ??= clock.every(TICK_MS, tick);
    return {
      dispose: () => {
        live.delete(sim);
        if (live.size === 0) {
          cancel?.();
          cancel = undefined;
          began = undefined;
        }
        sim.socket?.close();
      },
    };
  });
}
