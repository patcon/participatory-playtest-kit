import { seededRng } from "@workspace/datasets";
import { TICK_MS } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_PLAN, enterNeighbours } from "../src/simulation/entering.ts";
import type { SimPlan } from "../src/simulation/entering.ts";
import { seating } from "../src/simulation/seating.ts";

const SIMS = Array.from({ length: 29 }, (_, i) => `sim-${i}`);
const seats = seating(DEFAULT_PLAN, "person", SIMS);
const codes = new Map(["person", ...SIMS].map((pid, i) => [pid, String(1000 + i)]));
const pidOf = (code: string) => [...codes].find(([, c]) => c === code)![0];

/** Every entry a sim makes, ticked every 100 ms to past the run's end. */
function entries(
  id: string,
  { plan = DEFAULT_PLAN, seed = 1, codeOf = (pid: string) => codes.get(pid) } = {},
) {
  const { joinAtMs = 0, act } = enterNeighbours(plan, seats, codeOf)(seededRng(seed), id);
  const made: Array<{ tMs: number; pid: string }> = [];
  for (let tMs = 0; tMs <= plan.durationMs + 1000; tMs += TICK_MS) {
    for (const action of act(tMs, tMs)) {
      made.push({ tMs, pid: pidOf(action.code) });
    }
  }
  return { joinAtMs, made };
}

describe("enterNeighbours", () => {
  it("joins in the first half, then enters its front and right neighbours once each, by the end", () => {
    const id = seats.pidAt({ row: 3, col: 3 })!;
    for (let seed = 0; seed < 20; seed++) {
      const { joinAtMs, made } = entries(id, { seed });
      expect(joinAtMs).toBeGreaterThanOrEqual(0);
      expect(joinAtMs).toBeLessThanOrEqual(DEFAULT_PLAN.durationMs / 2);
      expect(made.map((e) => e.pid).toSorted()).toEqual(
        ["person", seats.pidAt({ row: 3, col: 4 })!].toSorted(),
      );
      for (const { tMs } of made) {
        expect(tMs).toBeGreaterThanOrEqual(joinAtMs);
        expect(tMs).toBeLessThanOrEqual(DEFAULT_PLAN.durationMs + TICK_MS);
      }
    }
  });

  it("tries again on a later tick while the neighbour has no code yet", () => {
    const id = seats.pidAt({ row: 3, col: 3 })!;
    const late = DEFAULT_PLAN.durationMs + 2000;
    let now = 0;
    const plan: SimPlan = { ...DEFAULT_PLAN, neighbours: 1 };
    const { act } = enterNeighbours(plan, seats, (pid) =>
      now >= late ? codes.get(pid) : undefined,
    )(seededRng(1), id);
    const made: Array<number> = [];
    for (now = 0; now <= 25_000; now += TICK_MS) {
      if (act(now, now).length > 0) {
        made.push(now);
      }
    }
    expect(made).toEqual([late]);
  });

  it("enters the whole part of a fractional count always, and one more that often", () => {
    const plan: SimPlan = { ...DEFAULT_PLAN, neighbours: 2.7 };
    const id = seats.pidAt({ row: 2, col: 2 })!;
    const counts = Array.from(
      { length: 200 },
      (_, seed) => entries(id, { plan, seed }).made.length,
    );
    expect(new Set(counts)).toEqual(new Set([2, 3]));
    const threes = counts.filter((n) => n === 3).length / counts.length;
    expect(threes).toBeGreaterThan(0.55);
    expect(threes).toBeLessThan(0.85);
  });

  it("does nothing for a sim with no seat", () => {
    expect(entries("sim-extra").made).toEqual([]);
  });
});
