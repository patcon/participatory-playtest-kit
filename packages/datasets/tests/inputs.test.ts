import { describe, expect, it } from "vite-plus/test";
import { DataInputsSchema } from "../src/index.ts";

const sample = { kind: "sample", sample: "upbringing", seed: 3 };
const table = {
  kind: "table",
  dataset: {
    producedBy: "Check-in",
    ids: ["a"],
    columns: { age: { kind: "number", values: [30] } },
  },
};

describe("DataInputsSchema", () => {
  it("reads a list of samples and tables, each with its own id", () => {
    const inputs = [
      { id: "upbringing", source: sample },
      { id: "check-in", source: table },
    ];
    expect(DataInputsSchema.parse(structuredClone(inputs))).toEqual(inputs);
  });

  it.each([
    [
      "two inputs with one id",
      [
        { id: "x", source: sample },
        { id: "x", source: table },
      ],
    ],
    ["an unknown sample", [{ id: "x", source: { ...sample, sample: "weather" } }]],
    [
      "a table whose columns don't fit its ids",
      [{ id: "x", source: { ...table, dataset: { ...table.dataset, ids: ["a", "b"] } } }],
    ],
    ["an empty id", [{ id: "", source: sample }]],
  ])("rejects %s", (_, inputs) => {
    expect(DataInputsSchema.safeParse(inputs).success).toBe(false);
  });
});
