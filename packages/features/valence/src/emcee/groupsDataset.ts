import type { Dataset, Graph } from "@workspace/datasets";
import type { Cluster } from "../feature.ts";

/** The label column's name in an export. */
export const GROUP_COLUMN = "valence group";

/** A group's level: "Group 1" for code 0, as the emcee's roster numbers them. */
export const groupName = (code: number) => `Group ${code + 1}`;

/**
 * The room's live groups as a dataset for another activity, such as matchmaking: a row per phone in
 * `ids`, a `valence group` label (missing for a phone the room hasn't grouped yet), and the kNN graph
 * that grouped them as `neighbours`, each pair among `ids` both ways.
 */
export function groupsDataset(
  ids: ReadonlyArray<string>,
  clusters: ReadonlyMap<string, Cluster>,
): Dataset {
  const codes = [...new Set(ids.flatMap((id) => clusters.get(id)?.group ?? []))].toSorted(
    (a, b) => a - b,
  );
  const level = new Map(codes.map((code, i) => [code, i]));
  const row = new Map(ids.map((id, i) => [id, i]));
  const neighbours: Graph = { i: [], j: [], weight: [] };
  ids.forEach((id, i) => {
    for (const [other, weight] of clusters.get(id)?.neighbours ?? []) {
      const j = row.get(other);
      if (j !== undefined && j !== i) {
        neighbours.i.push(i);
        neighbours.j.push(j);
        neighbours.weight.push(weight);
      }
    }
  });
  return {
    producedBy: "Valence",
    ids: [...ids],
    columns: {
      [GROUP_COLUMN]: {
        kind: "label",
        levels: codes.map(groupName),
        ordered: false,
        codes: ids.map((id) => level.get(clusters.get(id)?.group ?? -1) ?? -1),
      },
    },
    graphs: { neighbours },
  };
}
