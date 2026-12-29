import { seededRng } from "@workspace/datasets";
import { TICK_MS } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_PLAN, enterNeighbours } from "../src/simulation/entering.ts";

const codes = new Map(["person", "right", "other"].map((pid, i) => [pid, String(1000 + i)]));
const pidOf = (code: string) => [...codes].find(([, c]) => c === code)![0];
const picksFor = (id: string) => (id === "sim" ? ["person", "right"] : []);

/** Every entry a sim makes, ticked every 100 ms to past the run's end. */
function entries(id: string, { seed = 1, codeOf = (pid: string) => codes.get(pid) } = {}) {
  const { joinAtMs = 0, act } = enterNeighbours(
    DEFAULT_PLAN,
    picksFor,
    codeOf,
  )(seededRng(seed), id);
  const made: Array<{ tMs: number; pid: string }> = [];
  for (let tMs = 0; tMs <= DEFAULT_PLAN.durationMs + 1000; tMs += TICK_MS) {
    for (const action of act(tMs, tMs)) {
      made.push({ tMs, pid: pidOf(action.code) });
    }
  }
  return { joinAtMs, made };
}

describe("enterNeighbours", () => {
  it("joins in the first half, then enters each of its picks once, by the end", () => {
    for (let seed = 0; seed < 20; seed++) {
      const { joinAtMs, made } = entries("sim", { seed });
      expect(joinAtMs).toBeGreaterThanOrEqual(0);
      expect(joinAtMs).toBeLessThanOrEqual(DEFAULT_PLAN.durationMs / 2);
      expect(made.map((e) => e.pid).toSorted()).toEqual(["person", "right"]);
      for (const { tMs } of made) {
        expect(tMs).toBeGreaterThanOrEqual(joinAtMs);
        expect(tMs).toBeLessThanOrEqual(DEFAULT_PLAN.durationMs + TICK_MS);
      }
    }
  });

  it("tries again on a later tick while the neighbour has no code yet", () => {
    const late = DEFAULT_PLAN.durationMs + 2000;
    let now = 0;
    const { act } = enterNeighbours(
      DEFAULT_PLAN,
      () => ["person"],
      (pid) => (now >= late ? codes.get(pid) : undefined),
    )(seededRng(1), "sim");
    const made: Array<number> = [];
    for (now = 0; now <= 25_000; now += TICK_MS) {
      if (act(now, now).length > 0) {
        made.push(now);
      }
    }
    expect(made).toEqual([late]);
  });

  it("does nothing for a sim with no picks", () => {
    expect(entries("sim-extra").made).toEqual([]);
  });
});
