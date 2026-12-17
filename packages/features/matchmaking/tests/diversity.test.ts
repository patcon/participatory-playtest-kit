import { seededRng, vectorsFor } from "@workspace/datasets";
import type { Dataset } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import { FITS, match } from "../src/matching/match.ts";
import type { Aim, Algorithm, Grouping, Vectors } from "../src/matching/match.ts";
import { groupSizes } from "../src/matching/split.ts";

const LEVELS = ["rural", "suburban", "urban"];

/** Nine people, three from each upbringing: r0 r1 r2 rural, s0… suburban, u0… urban. */
const NINE = LEVELS.flatMap((level) => [0, 1, 2].map((i) => `${level[0]}${i}`));

const UPBRINGING: Dataset = {
  producedBy: "Survey",
  ids: NINE,
  columns: {
    upbringing: {
      kind: "label",
      levels: LEVELS,
      ordered: false,
      codes: NINE.map((id) => LEVELS.findIndex((level) => level[0] === id[0])),
    },
  },
};

const vectors = vectorsFor(
  [{ id: "survey", dataset: UPBRINGING }],
  [{ dataset: "survey", column: "upbringing" }],
  NINE,
);

const threeGroups: Grouping = { by: "groupCount", groupCount: 3 };

/** Ten people, 2 rural, 6 suburban and 2 urban: three groups of them are 4·3·3. */
const TEN = ["r0", "r1", "s0", "s1", "s2", "s3", "s4", "s5", "u0", "u1"];

const tenVectors = vectorsFor(
  [
    {
      id: "survey",
      dataset: {
        producedBy: "Survey",
        ids: TEN,
        columns: {
          upbringing: {
            kind: "label",
            levels: LEVELS,
            ordered: false,
            codes: TEN.map((id) => LEVELS.findIndex((level) => level[0] === id[0])),
          },
        },
      },
    },
  ],
  [{ dataset: "survey", column: "upbringing" }],
  TEN,
);

/** The within-group sum of squared distances from each person to their group's centroid. */
function withinGroups(groups: Array<Array<string>>, points: Vectors): number {
  return groups.reduce((total, group) => {
    const rows = group.map((id) => points.get(id) ?? []);
    const centroid = (rows[0] ?? []).map(
      (_, d) => rows.reduce((sum, row) => sum + (row[d] ?? 0), 0) / rows.length,
    );
    return (
      total +
      rows.reduce(
        (sum, row) => sum + row.reduce((s, x, d) => s + (x - (centroid[d] ?? 0)) ** 2, 0),
        0,
      )
    );
  }, 0);
}

const diverse = (aim: Aim): Algorithm => ({ by: "diversity", aim, fields: [] });

/** Each group's upbringings, as their initials, sorted. */
const levelsIn = (groups: Array<Array<string>>) =>
  groups.map((group) =>
    group
      .map((id) => id[0])
      .toSorted()
      .join(""),
  );

describe("diversity", () => {
  it.each([1, 2, 3, 4, 5])(
    "at max, puts one of each upbringing in each group (seed %i)",
    (seed) => {
      const groups = match(
        NINE,
        { algorithm: diverse("max"), grouping: threeGroups },
        seededRng(seed),
        vectors,
      );
      expect(levelsIn(groups)).toEqual(["rsu", "rsu", "rsu"]);
    },
  );

  it.each([1, 2, 3, 4, 5])(
    "at min, puts each upbringing in a group of its own (seed %i)",
    (seed) => {
      const groups = match(
        NINE,
        { algorithm: diverse("min"), grouping: threeGroups },
        seededRng(seed),
        vectors,
      );
      expect(levelsIn(groups).toSorted()).toEqual(["rrr", "sss", "uuu"]);
    },
  );

  it("at max, never puts two of a level's few people together when another level has most", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const groups = match(
        TEN,
        { algorithm: diverse("max"), grouping: threeGroups },
        seededRng(seed),
        tenVectors,
      );
      expect(groups.map((g) => g.length)).toEqual([4, 3, 3]);
      for (const group of groups) {
        expect(group.filter((id) => id[0] === "r").length).toBeLessThanOrEqual(1);
        expect(group.filter((id) => id[0] === "u").length).toBeLessThanOrEqual(1);
      }
    }
  });

  it("spreads points within groups more at max than at random, and less at min", () => {
    const rng = seededRng(42);
    const ids = Array.from({ length: 24 }, (_, i) => `p${i}`);
    const points: Vectors = new Map(ids.map((id) => [id, [rng(), rng()]]));
    const groupsOf = (algorithm: Algorithm, seed: number) =>
      match(
        ids,
        { algorithm, grouping: { by: "groupCount", groupCount: 6 } },
        seededRng(seed),
        points,
      );
    for (const seed of [1, 2, 3, 4, 5]) {
      const max = withinGroups(groupsOf(diverse("max"), seed), points);
      const random = withinGroups(groupsOf({ by: "random" }, seed), points);
      const min = withinGroups(groupsOf(diverse("min"), seed), points);
      expect(max).toBeGreaterThan(random);
      expect(random).toBeGreaterThan(min);
    }
  });

  it("gives the same groups for the same seed", () => {
    const config = { algorithm: diverse("max"), grouping: threeGroups };
    expect(match(NINE, config, seededRng(9), vectors)).toEqual(
      match(NINE, config, seededRng(9), vectors),
    );
    expect(match(TEN, config, seededRng(9), tenVectors)).toEqual(
      match(TEN, config, seededRng(9), tenVectors),
    );
  });

  const groupings: Array<Grouping> = [
    ...[2, 3, 4].map((groupCount): Grouping => ({ by: "groupCount", groupCount })),
    ...[2, 3, 4].flatMap((groupSize) =>
      FITS.map((fit): Grouping => ({ by: "groupSize", fit, groupSize })),
    ),
  ];

  it("deals exactly the sizes groupSizes gives, placing everyone once, including people without a vector", () => {
    for (let n = 2; n <= 30; n += 1) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const someMissing: Vectors = new Map(
        ids.map((id, i) => [id, i % 4 === 0 ? null : [i % 3, i % 5]]),
      );
      for (const grouping of groupings) {
        for (const aim of ["max", "min"] as const) {
          const groups = match(
            ids,
            { algorithm: diverse(aim), grouping },
            seededRng(n),
            someMissing,
          );
          expect(groups.map((g) => g.length)).toEqual(groupSizes(n, grouping));
          expect(groups.flat().toSorted()).toEqual(ids.toSorted());
        }
      }
    }
  });

  it("with no vectors, groups at random: the seed decides", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `p${i}`);
    const config = { algorithm: diverse("max"), grouping: threeGroups };
    const groups = match(ids, config, seededRng(1));
    expect(groups.map((g) => g.length)).toEqual([4, 4, 4]);
    expect(groups).not.toEqual(match(ids, config, seededRng(2)));
  });
});
