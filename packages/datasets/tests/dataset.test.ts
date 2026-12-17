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
