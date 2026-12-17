import type { Column } from "./dataset.ts";

/**
 * A column at a glance, over the people who have a value (`known`): a label's count per level, a
 * number's range and mean, or a vector's size and its first two dimensions as points to plot, east
 * and north for a geo vector.
 */
export type ColumnSummary =
  | { kind: "label"; known: number; counts: Array<{ level: string; count: number }> }
  | {
      kind: "number";
      known: number;
      stats: { min: number; mean: number; max: number } | null;
    }
  | { kind: "vector"; known: number; dims: number; points: Array<[number, number]> };

export function summaryOf(column: Column): ColumnSummary {
  switch (column.kind) {
    case "label": {
      const counts = column.levels.map((level, code) => ({
        level,
        count: column.codes.filter((c) => c === code).length,
      }));
      return { kind: "label", known: counts.reduce((sum, { count }) => sum + count, 0), counts };
    }
    case "number": {
      const values = column.values.filter((v) => v !== null);
      const stats =
        values.length === 0
          ? null
          : {
              min: Math.min(...values),
              mean: values.reduce((a, b) => a + b, 0) / values.length,
              max: Math.max(...values),
            };
      return { kind: "number", known: values.length, stats };
    }
    case "vector": {
      const values = column.values.filter((v) => v !== null);
      const points =
        column.dims < 2
          ? []
          : values.map(([a = 0, b = 0]): [number, number] => (column.geo ? [b, a] : [a, b]));
      return { kind: "vector", known: values.length, dims: column.dims, points };
    }
  }
}
