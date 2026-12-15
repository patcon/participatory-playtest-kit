import { ACT, answerPing } from "@workspace/room";
import { connectAgent, policyCrowd, randomDelay } from "@workspace/simulator";
import type { AgentTarget, ConnectSim, SimClock, SimCrowd, SimPolicy } from "@workspace/simulator";
import { matchmaking } from "../feature.ts";
import type { ParticipantAction, ParticipantStatus } from "../feature.ts";

/** The most simulated participants a page runs at once. */
export const MAX_SIMS = 50;
/** How many sims the Simulator starts with, as in the scenario of 7 in two groups. */
export const DEFAULT_SIMS = 7;

/** How long a sim waits before ticking "Found them" by itself: long enough to watch the counts go up, short enough not to wait on. */
export const TAP_DELAY_MS = { min: 2000, max: 8000 };

/** How often a sim the room doesn't list as ready says so again. */
export const READY_AGAIN_MS = 1000;

const READY: ParticipantAction = { type: "ready" };
const FOUND: ParticipantAction = { type: "found", found: true };

/** What a sim reads from outside: where the room has it, and what the Simulator pane says. */
export interface SimDriver {
  /** This sim's status as the emcee's view last listed it, or undefined before it's listed. */
  statusOf: (id: string) => ParticipantStatus | undefined;
  autoConfirm: () => boolean;
  /** True, once, for each "Found them" tapped on this sim's card. */
  takeTap: (id: string) => boolean;
}

/**
 * A matchmaking sim: the protocol a phone speaks, with no screen. Ready as soon as it's in, and
 * again whenever the room lists it as not ready. Once matched with auto-confirm on, it ticks
 * "Found them" after a random 2–8 s; turning auto-confirm on later starts the wait then. A tap on
 * its card ticks it at once.
 */
export function matchmaker(driver: SimDriver): SimPolicy<ParticipantAction> {
  return (random, id) => {
    let readyAt: number | undefined;
    let armedAt: number | undefined;
    let delay = 0;
    let tapped = false;
    /** Ready again at most once a second, until the room lists this sim as ready. */
    const ready = (tMs: number): Array<ParticipantAction> => {
      if (readyAt !== undefined && tMs - readyAt < READY_AGAIN_MS) {
        return [];
      }
      readyAt = tMs;
      return [READY];
    };
    /** Matched: a card's tap at once, or with auto-confirm on, a tap once its wait is up. */
    const find = (tMs: number): Array<ParticipantAction> => {
      if (driver.takeTap(id)) {
        tapped = true;
        return [FOUND];
      }
      if (tapped || !driver.autoConfirm()) {
        armedAt = undefined;
        return [];
      }
      if (armedAt === undefined) {
        armedAt = tMs;
        delay = randomDelay(TAP_DELAY_MS.min, TAP_DELAY_MS.max, random);
      }
      tapped = tMs - armedAt >= delay;
      return tapped ? [FOUND] : [];
    };
    return {
      act: (tMs) => {
        const status = driver.statusOf(id);
        if (status === undefined || status === "joined") {
          return ready(tMs);
        }
        if (status === "matched") {
          return find(tMs);
        }
        armedAt = undefined;
        tapped = false;
        return [];
      },
    };
  };
}

export function matchmakingCrowd(
  connect: ConnectSim,
  driver: SimDriver,
  options: { seed?: number; clock?: SimClock } = {},
): SimCrowd {
  return policyCrowd({
    connect,
    policy: matchmaker(driver),
    send: (socket, action) => socket.call(ACT, [action]),
    onMessage: answerPing,
    ...options,
  });
}

/** Sims connect as /participate does, each its own participant, asking for no views. */
export function connectMatchmaking(
  uuid: string,
  target: Pick<AgentTarget, "host" | "protocol"> = {},
): ConnectSim {
  return connectAgent({
    agent: matchmaking.name,
    name: uuid,
    query: { role: "participant", views: "none" },
    ...target,
  });
}
