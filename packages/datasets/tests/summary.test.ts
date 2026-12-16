import { describe, expect, it } from "vite-plus/test";
import { summaryOf } from "../src/index.ts";

describe("summaryOf", () => {
  it("counts a label's people per level, leaving out anyone missing", () => {
    expect(
      summaryOf({
        kind: "label",
        levels: ["rural", "urban"],
        ordered: false,
        codes: [1, -1, 1, 0],
      }),
    ).toEqual({
      kind: "label",
      known: 3,
      counts: [
        { level: "rural", count: 1 },
        { level: "urban", count: 2 },
      ],
    });
  });

  it("gives a number's min, mean and max, or none when no one has one", () => {
    expect(summaryOf({ kind: "number", values: [4, null, 10, 1] })).toEqual({
      kind: "number",
      known: 3,
      stats: { min: 1, mean: 5, max: 10 },
    });
    expect(summaryOf({ kind: "number", values: [null] })).toEqual({
      kind: "number",
      known: 0,
      stats: null,
    });
  });

  it("plots a vector's first two dimensions, east then north for a geo one", () => {
    expect(summaryOf({ kind: "vector", dims: 3, values: [[1, 2, 3], null] })).toEqual({
      kind: "vector",
      known: 1,
      dims: 3,
      points: [[1, 2]],
    });
    expect(
      summaryOf({ kind: "vector", dims: 2, geo: true, values: [[43.6, -79.4]] }),
    ).toMatchObject({
      points: [[-79.4, 43.6]],
    });
    expect(summaryOf({ kind: "vector", dims: 1, values: [[5]] })).toMatchObject({ points: [] });
  });
});
