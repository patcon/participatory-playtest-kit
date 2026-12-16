import { vectorsFor } from "@workspace/datasets";
import type { Dataset } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import { seededRng } from "@workspace/datasets";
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

  it("gives the same groups for the same seed", () => {
    const config = { algorithm: diverse("max"), grouping: threeGroups };
    expect(match(NINE, config, seededRng(9), vectors)).toEqual(
      match(NINE, config, seededRng(9), vectors),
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
