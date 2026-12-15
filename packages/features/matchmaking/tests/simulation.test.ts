import { describe, expect, it } from "vite-plus/test";
import type { ParticipantStatus } from "../src/feature.ts";
import { READY_AGAIN_MS, TAP_DELAY_MS, matchmaker } from "../src/simulation/index.ts";

/**
 * Ported from the playtest kit's `SimulatedParticipant.test.ts`. A sim there read its own view and
 * set timers; here it's a policy stepped through made-up times, reading its status from the
 * emcee's view. Closing a sim's socket and dropping what it would have sent is `policyCrowd`'s
 * job, tested in packages/simulator.
 */
function simulated({ autoConfirm = true } = {}) {
  let status: ParticipantStatus | undefined;
  let auto = autoConfirm;
  let taps = 0;
  const sim = matchmaker({
    statusOf: () => status,
    autoConfirm: () => auto,
    takeTap: () => taps-- > 0,
  })(() => 0, "sim-1");
  return {
    at: (tMs: number) => sim.act(tMs),
    set: (next: ParticipantStatus | undefined) => {
      status = next;
    },
    setAutoConfirm: (on: boolean) => {
      auto = on;
    },
    tap: () => {
      taps += 1;
    },
  };
}

const DELAY = TAP_DELAY_MS.min;
const READY = [{ type: "ready" }];
const FOUND = [{ type: "found", found: true }];

describe("matchmaker", () => {
  it("says it is ready until the room lists it as ready, at most once a second", () => {
    const sim = simulated();
    expect(sim.at(0)).toEqual(READY);
    expect(sim.at(READY_AGAIN_MS - 1)).toEqual([]);
    sim.set("joined");
    expect(sim.at(READY_AGAIN_MS)).toEqual(READY);
    sim.set("waiting");
    expect(sim.at(5 * READY_AGAIN_MS)).toEqual([]);
  });

  it("taps found once, after the delay, when matched with auto-confirm on", () => {
    const sim = simulated();
    sim.set("matched");
    expect(sim.at(0)).toEqual([]);
    expect(sim.at(DELAY - 1)).toEqual([]);
    expect(sim.at(DELAY)).toEqual(FOUND);
    expect(sim.at(DELAY + 100)).toEqual([]);
  });

  it("forgets a pending tap when the round ends first", () => {
    const sim = simulated();
    sim.set("matched");
    sim.at(0);
    sim.set("waiting");
    expect(sim.at(DELAY)).toEqual([]);
  });

  it("waits for a manual tap with auto-confirm off, and starts the delay when it is turned on", () => {
    const sim = simulated({ autoConfirm: false });
    sim.set("matched");
    expect(sim.at(0)).toEqual([]);
    expect(sim.at(DELAY)).toEqual([]);
    sim.setAutoConfirm(true);
    expect(sim.at(DELAY + 1)).toEqual([]);
    expect(sim.at(2 * DELAY)).toEqual([]);
    expect(sim.at(2 * DELAY + 1)).toEqual(FOUND);
  });

  it("taps at once when its card's Found them is tapped", () => {
    const sim = simulated({ autoConfirm: false });
    sim.set("matched");
    sim.tap();
    expect(sim.at(0)).toEqual(FOUND);
    expect(sim.at(100)).toEqual([]);
  });

  it("is ready to tap again in the next round", () => {
    const sim = simulated();
    sim.set("matched");
    sim.at(0);
    expect(sim.at(DELAY)).toEqual(FOUND);
    sim.set("waiting");
    sim.at(DELAY + 100);
    sim.set("matched");
    expect(sim.at(DELAY + 200)).toEqual([]);
    expect(sim.at(2 * DELAY + 200)).toEqual(FOUND);
  });
});
