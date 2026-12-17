import type { Dataset } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import type { DataInput } from "../src/feature.ts";
import { dataColours, LEVEL_COLOURS, MISSING, SCALE } from "../src/front/dataColours.ts";

const SURVEY: Dataset = {
  producedBy: "Survey",
  ids: ["a", "b", "c", "d"],
  columns: {
    home: {
      kind: "label",
      levels: ["rural", "suburban", "urban"],
      ordered: false,
      codes: [0, 2, 0, -1],
    },
    age: { kind: "number", values: [20, 30, 40, null] },
    view: {
      kind: "vector",
      dims: 2,
      values: [[0, 0], [1, 2], [2, 4], null],
    },
  },
};

const INPUTS: Array<DataInput> = [
  { id: "survey", source: { kind: "table", dataset: SURVEY } },
  { id: "opinions", source: { kind: "sample", sample: "opinions", seed: 3 } },
];

const colours = (column: string, ids = ["a", "b", "c", "d"]) =>
  dataColours(INPUTS, { dataset: "survey", column }, ids);

describe("dataColours", () => {
  it("gives each level its own colour, the legend lists them, and no value is grey", () => {
    const home = colours("home", ["a", "b", "c", "d", "stranger"]);
    expect(home?.fills).toEqual(
      new Map([
        ["a", LEVEL_COLOURS[0]],
        ["b", LEVEL_COLOURS[2]],
        ["c", LEVEL_COLOURS[0]],
        ["d", MISSING],
        ["stranger", MISSING],
      ]),
    );
    expect(home?.legend).toEqual({
      kind: "levels",
      levels: [
        { label: "rural", colour: LEVEL_COLOURS[0] },
        { label: "suburban", colour: LEVEL_COLOURS[1] },
        { label: "urban", colour: LEVEL_COLOURS[2] },
      ],
    });
    expect(home?.missing).toBe(true);
    expect(home?.title).toBe("home");
  });

  it("puts a number on the scale from its min to its max, and the legend shows them", () => {
    const age = colours("age");
    expect(age?.fills.get("a")).toBe(SCALE[0]);
    expect(age?.fills.get("c")).toBe(SCALE.at(-1));
    expect([SCALE[0], SCALE.at(-1), MISSING]).not.toContain(age?.fills.get("b"));
    expect(age?.fills.get("d")).toBe(MISSING);
    expect(age?.legend).toEqual({ kind: "scale", low: "20", high: "40", stops: SCALE });
  });

  it("puts a vector on the scale by its first principal component", () => {
    const view = colours("view");
    expect(new Set([view?.fills.get("a"), view?.fills.get("c")])).toEqual(
      new Set([SCALE[0], SCALE.at(-1)]),
    );
    expect([SCALE[0], SCALE.at(-1), MISSING]).not.toContain(view?.fills.get("b"));
    expect(view?.fills.get("d")).toBe(MISSING);
    expect(view?.title).toBe("view, first component");
    expect(view?.legend).toMatchObject({ kind: "scale", low: "low", high: "high" });
  });

  it("colours everyone a sample makes rows for", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5"];
    const cluster = dataColours(INPUTS, { dataset: "opinions", column: "cluster" }, ids);
    expect(cluster?.missing).toBe(false);
    for (const id of ids) {
      expect(LEVEL_COLOURS).toContain(cluster?.fills.get(id));
    }
  });

  it("is null for an input or a column the room doesn't have", () => {
    expect(dataColours(INPUTS, { dataset: "gone", column: "home" }, ["a"])).toBeNull();
    expect(colours("shoe size")).toBeNull();
    expect(colours("constructor")).toBeNull();
  });
});
