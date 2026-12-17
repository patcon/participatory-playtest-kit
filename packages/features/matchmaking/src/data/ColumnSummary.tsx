import { summaryOf } from "@workspace/datasets";
import type { Column, ColumnSummary as Summary } from "@workspace/datasets";

const WIDTH = 100;
const HEIGHT = 60;
const PAD = 4;

/** `values` scaled into [PAD, size − PAD], or the middle when they're all the same. */
function scaled(values: ReadonlyArray<number>, size: number): Array<number> {
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  return values.map((v) => (span === 0 ? size / 2 : PAD + ((v - min) / span) * (size - 2 * PAD)));
}

/** A small scatter of points, x to the right and y up. */
function Scatter({ points }: { points: ReadonlyArray<[number, number]> }) {
  const xs = scaled(
    points.map(([x]) => x),
    WIDTH,
  );
  const ys = scaled(
    points.map(([, y]) => y),
    HEIGHT,
  );
  return (
    <svg
      aria-hidden
      className="h-20 w-full rounded border bg-muted/30 text-primary"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    >
      {xs.map((x, i) => (
        <circle
          cx={x}
          cy={HEIGHT - (ys[i] ?? 0)}
          fill="currentColor"
          key={i}
          opacity={0.6}
          r={1.5}
        />
      ))}
    </svg>
  );
}

const round = (n: number) => Number(n.toFixed(1));

/** A summary's line: a count per level, a number's range and mean, or a vector's size. */
function lineOf(summary: Summary, column: Column): string {
  switch (summary.kind) {
    case "label":
      return summary.counts.map(({ level, count }) => `${level} ${count}`).join(" · ");
    case "number":
      return summary.stats
        ? `min ${round(summary.stats.min)} · mean ${round(summary.stats.mean)} · max ${round(summary.stats.max)}`
        : "no values";
    case "vector": {
      const geo = column.kind === "vector" && column.geo ? ", lat/lon" : "";
      return `${summary.dims} ${summary.dims === 1 ? "dim" : "dims"}${geo}`;
    }
  }
}

/** One column over the people here: a count per level, a number's range and mean, or a vector's size and a scatter. */
export function ColumnSummary({ name, column }: { name: string; column: Column }) {
  const summary = summaryOf(column);
  const rows = column.kind === "label" ? column.codes.length : column.values.length;
  return (
    <li className="flex flex-col gap-1">
      <div className="flex justify-between gap-2">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground tabular-nums">{`${summary.known}/${rows} have values`}</span>
      </div>
      <p className="text-muted-foreground tabular-nums">{lineOf(summary, column)}</p>
      {summary.kind === "vector" && summary.points.length > 0 && (
        <Scatter points={summary.points} />
      )}
    </li>
  );
}
