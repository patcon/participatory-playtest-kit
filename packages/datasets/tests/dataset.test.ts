import { describe, expect, it } from "vite-plus/test";
import { DatasetSchema, datasetOf, parseDataset, SAMPLE_IDS, SAMPLES } from "../src/index.ts";
import type { Column, Dataset } from "../src/index.ts";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `sim-${i.toString(16)}`);

const lengthOf = (column: Column) =>
  column.kind === "label" ? column.codes.length : column.values.length;

const rowOf = (d: Dataset, row: number) =>
  Object.values(d.columns).map((c) => (c.kind === "label" ? c.codes[row] : c.values[row]));

const TABLE: Dataset = {
  producedBy: "Check-in",
  ids: ["a", "b"],
  columns: {
    age: { kind: "number", values: [30, null] },
    team: { kind: "label", levels: ["red", "blue"], ordered: false, codes: [1, 0] },
    home: { kind: "vector", dims: 2, geo: true, values: [[43.6, -79.4], null] },
  },
};

describe("DatasetSchema", () => {
  it("reads a dataset whose columns line up with its ids", () => {
    expect(DatasetSchema.parse(structuredClone(TABLE))).toEqual(TABLE);
  });

  it("rejects a column of the wrong length, a code past its levels, or a vector of the wrong size", () => {
    const bad: Array<Record<string, Column>> = [
      { age: { kind: "number", values: [30] } },
      { team: { kind: "label", levels: ["red"], ordered: false, codes: [0, 1] } },
      { team: { kind: "label", levels: ["red"], ordered: false, codes: [0, -2] } },
      { home: { kind: "vector", dims: 2, values: [[1, 2], [3]] } },
    ];
    for (const columns of bad) {
      expect(DatasetSchema.safeParse({ ...TABLE, columns }).success).toBe(false);
    }
  });
});

const GRAPHED: Dataset = {
  producedBy: "Valence",
  ids: ["a", "b", "c"],
  columns: {},
  graphs: {
    connectivities: { i: [0, 1, 1, 2], j: [1, 0, 2, 1], weight: [0.5, 0.5, 1, 1] },
    affinity: { i: [0, 2], j: [2, 2], weight: [-0.25, 3] },
  },
};

const withGraph = (graph: unknown) => ({ ...GRAPHED, graphs: { knn: graph } });

describe("graphs", () => {
  it("reads a dataset with graphs, one way or both, and one without", () => {
    expect(DatasetSchema.parse(structuredClone(GRAPHED))).toEqual(GRAPHED);
    expect(DatasetSchema.parse(structuredClone(TABLE))).not.toHaveProperty("graphs");
  });

  it.each([
    ["an edge with no j", { i: [0, 1], j: [1], weight: [1, 1] }],
    ["an edge with no weight", { i: [0, 1], j: [1, 0], weight: [1] }],
    ["an end past the rows", { i: [0], j: [3], weight: [1] }],
    ["a start past the rows", { i: [3], j: [0], weight: [1] }],
    ["the same edge twice", { i: [0, 0], j: [1, 1], weight: [1, 2] }],
  ])("says where a graph with %s goes wrong", (_, graph) => {
    expect(parseDataset(withGraph(graph))).toEqual({
      error: expect.stringMatching(/^graphs\.knn: Graph knn /),
    });
  });

  it.each([
    ["a negative row", { i: [-1], j: [0], weight: [1] }, /^graphs\.knn\.i\.0: /],
    ["a fractional row", { i: [0], j: [0.5], weight: [1] }, /^graphs\.knn\.j\.0: /],
    ["an infinite weight", { i: [0], j: [1], weight: [Infinity] }, /^graphs\.knn\.weight\.0: /],
    [
      "a weight that isn't a number",
      { i: [0], j: [1], weight: [Number.NaN] },
      /^graphs\.knn\.weight\.0: /,
    ],
  ])("says which entry of a graph with %s is wrong", (_, graph, where) => {
    expect(parseDataset(withGraph(graph))).toEqual({ error: expect.stringMatching(where) });
  });

  it("keeps a table's edges between the rows asked for, renumbered to their new place", () => {
    expect(datasetOf({ kind: "table", dataset: GRAPHED }, ["c", "z", "b"]).graphs).toEqual({
      connectivities: { i: [2, 0], j: [0, 2], weight: [1, 1] },
      affinity: { i: [0], j: [0], weight: [3] },
    });
  });

  it("gives a table without graphs none", () => {
    expect(datasetOf({ kind: "table", dataset: TABLE }, ["a"])).not.toHaveProperty("graphs");
  });
});

describe("parseDataset", () => {
  it("reads a dataset", () => {
    expect(parseDataset(structuredClone(TABLE))).toEqual({ dataset: TABLE });
  });

  it("says where a file of the wrong shape goes wrong", () => {
    const { producedBy: _, ...noProducer } = TABLE;
    const noCodes = {
      ...TABLE,
      columns: { team: { kind: "label", levels: ["red"], ordered: false } },
    };
    const short = { ...TABLE, columns: { age: { kind: "number", values: [30] } } };
    expect(parseDataset(noProducer)).toEqual({ error: expect.stringMatching(/^producedBy: /) });
    expect(parseDataset(noCodes)).toEqual({
      error: expect.stringMatching(/^columns\.team\.codes: /),
    });
    expect(parseDataset(short)).toEqual({ error: expect.stringMatching(/^columns\.age: /) });
    expect(parseDataset([])).toEqual({ error: expect.not.stringMatching(/^:/) });
  });
});

describe("datasetOf", () => {
  it.each(SAMPLE_IDS)("makes %s's columns, a row for each id", (sample) => {
    const dataset = datasetOf({ kind: "sample", sample, seed: 1 }, ids(12));
    expect(dataset.ids).toEqual(ids(12));
    expect(DatasetSchema.safeParse(dataset).success).toBe(true);
    expect(
      Object.fromEntries(Object.entries(dataset.columns).map(([name, c]) => [name, c.kind])),
    ).toEqual(SAMPLES[sample].columns);
    for (const column of Object.values(dataset.columns)) {
      expect(lengthOf(column)).toBe(12);
    }
  });

  it.each(SAMPLE_IDS)(
    "gives %s's person the same row in any crowd, and another for another seed",
    (sample) => {
      const alone = datasetOf({ kind: "sample", sample, seed: 3 }, ["sim-abcd"]);
      const crowd = datasetOf({ kind: "sample", sample, seed: 3 }, [...ids(20), "sim-abcd"]);
      const reseeded = datasetOf({ kind: "sample", sample, seed: 4 }, ["sim-abcd"]);
      expect(rowOf(crowd, 20)).toEqual(rowOf(alone, 0));
      expect(rowOf(reseeded, 0)).not.toEqual(rowOf(alone, 0));
    },
  );

  it("draws upbringing's levels in about their weights, suburban the most", () => {
    const column = datasetOf({ kind: "sample", sample: "upbringing", seed: 1 }, ids(2000)).columns
      .upbringing;
    const codes = column?.kind === "label" ? column.codes : [];
    const shares = [0, 1, 2].map((level) => codes.filter((c) => c === level).length / 2000);
    [0.2, 0.45, 0.35].forEach((weight, level) => {
      expect(Math.abs((shares[level] ?? 0) - weight)).toBeLessThan(0.04);
    });
  });

  it("looks up a table's rows by id, with missing values for anyone it lacks", () => {
    expect(datasetOf({ kind: "table", dataset: TABLE }, ["b", "z", "a"])).toEqual({
      producedBy: "Check-in",
      ids: ["b", "z", "a"],
      columns: {
        age: { kind: "number", values: [null, null, 30] },
        team: { kind: "label", levels: ["red", "blue"], ordered: false, codes: [0, -1, 1] },
        home: { kind: "vector", dims: 2, geo: true, values: [null, null, [43.6, -79.4]] },
      },
    });
  });
});
