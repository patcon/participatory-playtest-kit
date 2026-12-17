import { describe, expect, it } from "vite-plus/test";
import { firstComponent, seededRng, vectorsFor } from "../src/index.ts";
import type { Dataset } from "../src/index.ts";

const SURVEY: Dataset = {
  producedBy: "Survey",
  ids: ["a", "b", "c", "d"],
  columns: {
    age: { kind: "number", values: [20, 30, 40, null] },
    home: { kind: "label", levels: ["rural", "urban"], ordered: false, codes: [0, 1, 1, 0] },
    size: { kind: "label", levels: ["S", "M", "L"], ordered: true, codes: [0, 1, 2, 2] },
    place: {
      kind: "vector",
      dims: 2,
      geo: true,
      values: [
        [60, 0],
        [60, 1],
        [61, 0],
        [60, 0],
      ],
    },
  },
};

const inputs = [{ id: "survey", dataset: SURVEY }];
const ids = ["a", "b", "c", "d"];
const pick = (...columns: Array<string>) =>
  columns.map((column) => ({ dataset: "survey", column }));

const distance = (u: Array<number> | null | undefined, v: Array<number> | null | undefined) =>
  Math.hypot(...(u ?? []).map((x, i) => x - (v?.[i] ?? 0)));

/** The sum over people of each vector's squared length: the total variance times the head count. */
const spread = (vectors: Array<Array<number> | null>) =>
  vectors.reduce((sum, v) => sum + (v ?? []).reduce((s, x) => s + x * x, 0), 0);

describe("vectorsFor", () => {
  it("turns a number into its z-score", () => {
    const vectors = vectorsFor(inputs, pick("age"), ["a", "b", "c"]);
    const z = Math.sqrt(3 / 2);
    expect(vectors.get("a")?.[0]).toBeCloseTo(-z);
    expect(vectors.get("b")?.[0]).toBeCloseTo(0);
    expect(vectors.get("c")?.[0]).toBeCloseTo(z);
  });

  it("one-hots an unordered label, so each level is as far from every other", () => {
    const vectors = vectorsFor(inputs, pick("home"), ids);
    expect(vectors.get("a")).toHaveLength(2);
    expect(vectors.get("a")).toEqual(vectors.get("d"));
    expect(distance(vectors.get("a"), vectors.get("b"))).toBeGreaterThan(0);
  });

  it("ranks an ordered label, so S is nearer M than L", () => {
    const vectors = vectorsFor(inputs, pick("size"), ids);
    expect(vectors.get("a")).toHaveLength(1);
    expect(distance(vectors.get("a"), vectors.get("b"))).toBeCloseTo(
      distance(vectors.get("b"), vectors.get("c")),
    );
  });

  it("measures a geo vector in km, so a degree east is shorter than a degree north away from the equator", () => {
    const vectors = vectorsFor(inputs, pick("place"), ids);
    const meanLat = (60 + 60 + 61 + 60) / 4;
    expect(
      distance(vectors.get("a"), vectors.get("b")) / distance(vectors.get("a"), vectors.get("c")),
    ).toBeCloseTo(Math.cos((meanLat * Math.PI) / 180));
  });

  it("gives each pick the same total variance, and joins them end to end", () => {
    const both = vectorsFor(inputs, pick("home", "place"), ids);
    const home = [...vectorsFor(inputs, pick("home"), ids).values()];
    const place = [...vectorsFor(inputs, pick("place"), ids).values()];
    expect(spread(home)).toBeCloseTo(ids.length);
    expect(spread(place)).toBeCloseTo(ids.length);
    expect(both.get("b")).toEqual([...(home[1] ?? []), ...(place[1] ?? [])]);
  });

  it("gives null to anyone missing a picked value, or not in the dataset", () => {
    const vectors = vectorsFor(inputs, pick("home", "age"), [...ids, "e"]);
    expect(vectors.get("d")).toBeNull();
    expect(vectors.get("e")).toBeNull();
    expect(vectors.get("a")).toHaveLength(3);
  });

  it("leaves out a pick whose input or column isn't there", () => {
    const vectors = vectorsFor(
      inputs,
      [...pick("size", "nope"), { dataset: "gone", column: "age" }],
      ids,
    );
    expect(vectors.get("a")).toHaveLength(1);
  });
});

describe("firstComponent", () => {
  it("places rows along the line they spread out on, the same way up from any start", () => {
    const rows = [
      [0, 0],
      [1, 2],
      [2, 4],
      [3, 6],
    ];
    for (const seed of [1, 2, 3, 4]) {
      const scores = firstComponent(rows, seededRng(seed)) ?? [];
      expect(scores.map((x) => Math.round(x * 1000) / 1000)).toEqual(
        [-1.5, -0.5, 0.5, 1.5].map((t) => Math.round(t * Math.sqrt(5) * 1000) / 1000),
      );
    }
  });

  it("is null for rows that don't spread out", () => {
    expect(
      firstComponent(
        [
          [1, 2],
          [1, 2],
        ],
        seededRng(1),
      ),
    ).toBeNull();
  });
});
