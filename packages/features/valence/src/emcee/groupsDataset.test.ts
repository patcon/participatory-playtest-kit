import { parseDataset } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import type { Cluster } from "../feature.ts";
import { groupsDataset } from "./groupsDataset.ts";

const CLUSTERS = new Map<string, Cluster>([
  [
    "a",
    {
      group: 0,
      neighbours: [
        ["b", 0.75],
        ["gone", 1],
      ],
    },
  ],
  [
    "b",
    {
      group: 2,
      neighbours: [
        ["a", 0.75],
        ["c", 0.5],
      ],
    },
  ],
  ["c", { group: 2, neighbours: [["b", 0.5]] }],
  ["gone", { group: 5, neighbours: [["a", 1]] }],
]);

describe("groupsDataset", () => {
  it("is a dataset parseDataset takes, as matchmaking imports one", () => {
    const dataset = groupsDataset(["a", "b", "c", "new"], CLUSTERS);
    expect(parseDataset(structuredClone(dataset))).toEqual({ dataset });
  });

  it("labels each phone here by its group, one without a group missing", () => {
    const { producedBy, ids, columns } = groupsDataset(["a", "b", "c", "new"], CLUSTERS);
    expect(producedBy).toBe("Valence");
    expect(ids).toEqual(["a", "b", "c", "new"]);
    expect(columns["valence group"]).toEqual({
      kind: "label",
      levels: ["Group 1", "Group 3"],
      ordered: false,
      codes: [0, 1, 1, -1],
    });
  });

  it("keeps the kNN graph among the phones here, both ways", () => {
    const { graphs } = groupsDataset(["a", "b", "c"], CLUSTERS);
    expect(graphs?.neighbours).toEqual({
      i: [0, 1, 1, 2],
      j: [1, 0, 2, 1],
      weight: [0.75, 0.75, 0.5, 0.5],
    });
  });
});
