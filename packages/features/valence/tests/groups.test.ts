import { adjustedRandIndex } from "@workspace/clustering";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_GROUP_OPTIONS, groupPhones, resample } from "../src/groups/index.ts";
import type { Histories, Reading } from "../src/groups/index.ts";
import { simulatedRoom } from "./simulatedRoom.ts";

const SIMS = 20;
const RUN_MS = 300_000;
/** The window ending at each of 60, 90, ... 300 s of sim time. */
const TIMES = Array.from({ length: 9 }, (_, i) => 60_000 + i * 30_000);
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/**
 * The lowest mean ARI to accept over SEEDS × TIMES, per number of groups, each about 0.05 under what
 * grouping scores on these runs (0.48, 0.37 and 0.42) and above what a trivial split scores on them:
 * phones ranked by their mean valence over the window and cut into as many equal parts (0.37, 0.24
 * and 0.26). Over 80 seeds, the means of 10 consecutive seeds ranged down to 0.30, 0.35 and 0.27
 * (scripts/sweep-groups.ts has the sweep): groups that move together by design cap it, since in runs
 * where the groups' mean traces are closer than members stray from them, nothing separates them.
 */
const FLOOR = new Map([
  [2, 0.43],
  [3, 0.31],
  [4, 0.36],
]);

/**
 * A case groups 20 sims SEEDS × TIMES = 90 times and simulates 10 rooms of 300 s: about 2 s alone, and
 * up to three times that while every package's tests run at once, past the default 5 s.
 */
const NINETY_GROUPINGS_TIMEOUT_MS = 30_000;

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
    const found = groupPhones(histories, 29_000).groups;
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
    ).groups;
    expect(found.has("lifted")).toBe(false);
    expect(found.has("silent")).toBe(false);
    expect(found.size).toBe(histories.size);
  });

  it("keeps the previous run's codes for the same groups", () => {
    const { histories } = camps();
    const first = groupPhones(histories, 29_000).groups;
    const swapped = new Map([...first].map(([id, code]) => [id, code === 0 ? 7 : 3]));
    expect(groupPhones(histories, 29_000, DEFAULT_GROUP_OPTIONS, swapped).groups).toEqual(swapped);
  });

  it("puts a lone phone in a group of its own, and no phones in none", () => {
    expect(groupPhones(new Map([["a", readings([0, 0.4])]]), 10_000).groups).toEqual(
      new Map([["a", 0]]),
    );
    expect(groupPhones(new Map(), 10_000).groups.size).toBe(0);
  });

  it("gives each grouped phone its neighbours, both ways, nearer ones in its own camp", () => {
    const { histories, camp } = camps();
    const { neighbours } = groupPhones(histories, 29_000);
    expect([...neighbours.keys()].toSorted()).toEqual([...histories.keys()].toSorted());
    for (const [id, edges] of neighbours) {
      expect(edges.length).toBeGreaterThan(0);
      for (const [other, weight] of edges) {
        expect(other).not.toBe(id);
        expect(weight).toBeGreaterThan(0);
        expect(weight).toBeLessThanOrEqual(1);
        expect(neighbours.get(other)).toContainEqual([id, weight]);
      }
      const [nearest] = edges.toSorted((a, b) => b[1] - a[1]);
      expect(camp.get(nearest[0])).toBe(camp.get(id));
    }
  });

  describe.each([2, 3, 4])("on %i groups of sims", (groups) => {
    it(
      "recovers the sims' groups well beyond chance, and beyond a split by mean valence",
      { timeout: NINETY_GROUPINGS_TIMEOUT_MS },
      () => {
        const scores = SEEDS.flatMap((seed) => {
          const room = simulatedRoom(seed, SIMS, groups, RUN_MS);
          return TIMES.map((now) => {
            const histories = room.historiesAt(now, DEFAULT_GROUP_OPTIONS.windowMs);
            const found = groupPhones(histories, now).groups;
            const ids = [...room.truth.keys()];
            expect(found.size).toBe(SIMS);
            const truth = ids.map((id) => room.truth.get(id)!);
            const split = byMeanValence(histories, now, groups);
            return {
              found: adjustedRandIndex(
                ids.map((id) => found.get(id)!),
                truth,
              ),
              split: adjustedRandIndex(
                ids.map((id) => split.get(id)!),
                truth,
              ),
            };
          });
        });
        expect(mean(scores.map((s) => s.found))).toBeGreaterThanOrEqual(FLOOR.get(groups)!);
        // The floor is one a grouping that ignores how phones move together can't reach.
        expect(mean(scores.map((s) => s.split))).toBeLessThan(FLOOR.get(groups)!);
      },
    );
  });
});

const mean = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Phones ranked by mean valence over the window and cut into `parts` equal runs: a trivial grouping. */
function byMeanValence(histories: Histories, now: number, parts: number): Map<string, number> {
  const means = [...histories].map(([id, history]) => {
    const trace = resample(history, now, DEFAULT_GROUP_OPTIONS) ?? [0];
    return { id, mean: mean(trace) };
  });
  const ranked = means.toSorted((a, b) => a.mean - b.mean);
  return new Map(ranked.map(({ id }, rank) => [id, Math.floor((rank * parts) / ranked.length)]));
}
