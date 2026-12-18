import { adjustedRandIndex } from "@workspace/clustering";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_GROUP_OPTIONS, groupPhones, resample } from "../src/groups/index.ts";
import type { Reading } from "../src/groups/index.ts";
import { simulatedRoom } from "./simulatedRoom.ts";

const SIMS = 20;
const RUN_MS = 300_000;
/** The window ending at each of 60, 90, ... 300 s of sim time. */
const TIMES = Array.from({ length: 9 }, (_, i) => 60_000 + i * 30_000);
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/**
 * The lowest mean ARI to accept over SEEDS × TIMES, per number of groups. Over 80 seeds the means of
 * 10 consecutive seeds were never below 0.30, 0.35 and 0.27 (scripts/sweep-groups.ts has the
 * sweep); each floor sits about 0.1 under that. Groups that move together by design cap it: in
 * runs where the groups' mean traces are closer than members stray from them, nothing separates them.
 */
const FLOOR = new Map([
  [2, 0.2],
  [3, 0.25],
  [4, 0.17],
]);

const window = { windowMs: 9000, stepMs: 1000 };

/** Readings from [ms, value] pairs. */
const readings = (...pairs: Array<[number, number | null]>): Array<Reading> =>
  pairs.map(([at, value]) => ({ at, value }));

/** Phones swinging in two clear camps, opposite ways, with a little noise each. */
function camps() {
  const histories = new Map<string, Array<Reading>>();
  const camp = new Map<string, number>();
  for (let p = 0; p < 12; p++) {
    const sign = p < 7 ? 1 : -1;
    const id = `phone-${p}`;
    camp.set(id, sign);
    histories.set(
      id,
      Array.from({ length: 30 }, (_, s) => ({
        at: s * 1000,
        value: Math.round(100 * sign * (0.6 * Math.sin(s / 3) + 0.01 * p)) / 100,
      })),
    );
  }
  return { histories, camp };
}

describe("resample", () => {
  it("carries each reading forward, including one from before the window", () => {
    expect(resample(readings([0, 0.5], [5000, -0.2]), 9000, window)).toEqual([
      0.5, 0.5, 0.5, 0.5, -0.2, -0.2, -0.2, -0.2, -0.2,
    ]);
  });

  it("holds the last value through a null", () => {
    expect(resample(readings([0, 0.2], [3000, null], [6000, 0.8]), 9000, window)).toEqual([
      0.2, 0.2, 0.2, 0.2, 0.2, 0.8, 0.8, 0.8, 0.8,
    ]);
  });

  it("fills the time before a phone's first value with that value", () => {
    expect(resample(readings([2000, null], [5000, -0.4], [7000, 0.1]), 9000, window)).toEqual([
      -0.4, -0.4, -0.4, -0.4, -0.4, -0.4, 0.1, 0.1, 0.1,
    ]);
  });

  it("has nothing for a phone with no value in the window, or only readings after now", () => {
    expect(resample([], 9000, window)).toBeUndefined();
    expect(resample(readings([0, null]), 9000, window)).toBeUndefined();
    expect(resample(readings([9500, 0.3]), 9000, window)).toBeUndefined();
  });
});

describe("groupPhones", () => {
  it("finds groups that move apart", () => {
    const { histories, camp } = camps();
    const found = groupPhones(histories, 29_000);
    const ids = [...camp.keys()];
    expect(
      adjustedRandIndex(
        ids.map((id) => found.get(id)!),
        ids.map((id) => camp.get(id)!),
      ),
    ).toBe(1);
  });

  it("leaves out a phone with no value in the window", () => {
    const { histories } = camps();
    const found = groupPhones(
      new Map([...histories, ["lifted", readings([0, null])], ["silent", []]]),
      29_000,
    );
    expect(found.has("lifted")).toBe(false);
    expect(found.has("silent")).toBe(false);
    expect(found.size).toBe(histories.size);
  });

  it("keeps the previous run's codes for the same groups", () => {
    const { histories } = camps();
    const first = groupPhones(histories, 29_000);
    const swapped = new Map([...first].map(([id, code]) => [id, code === 0 ? 7 : 3]));
    expect(groupPhones(histories, 29_000, DEFAULT_GROUP_OPTIONS, swapped)).toEqual(swapped);
  });

  it("puts a lone phone in a group of its own, and no phones in none", () => {
    expect(groupPhones(new Map([["a", readings([0, 0.4])]]), 10_000)).toEqual(new Map([["a", 0]]));
    expect(groupPhones(new Map(), 10_000).size).toBe(0);
  });

  describe.each([2, 3, 4])("on %i groups of sims", (groups) => {
    it("recovers the sims' groups well beyond chance", () => {
      const scores = SEEDS.flatMap((seed) => {
        const room = simulatedRoom(seed, SIMS, groups, RUN_MS);
        return TIMES.map((now) => {
          const found = groupPhones(room.historiesAt(now, DEFAULT_GROUP_OPTIONS.windowMs), now);
          const ids = [...room.truth.keys()];
          expect(found.size).toBe(SIMS);
          return adjustedRandIndex(
            ids.map((id) => found.get(id)!),
            ids.map((id) => room.truth.get(id)!),
          );
        });
      });
      const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
      expect(mean).toBeGreaterThanOrEqual(FLOOR.get(groups)!);
    });
  });
});
