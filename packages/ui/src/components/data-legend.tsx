import { MISSING } from "@workspace/ui/lib/data-colours";
import type { DataColours } from "@workspace/ui/lib/data-colours";

function Swatch({ colour, label }: { colour: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: colour }} />
      {label}
    </li>
  );
}

/** What the dots' colours mean: the column, then a swatch per level, or the scale's low and high ends. */
export function DataLegend({ colours }: { colours: DataColours }) {
  const { legend } = colours;
  return (
    <figure className="flex flex-col gap-1 text-xs" data-testid="data-legend">
      <figcaption className="font-medium">{colours.title}</figcaption>
      {legend.kind === "scale" && (
        <div className="flex w-32 flex-col gap-0.5">
          <div
            className="h-2 rounded-full"
            style={{ background: `linear-gradient(to right, ${legend.stops.join(", ")})` }}
          />
          <div className="flex justify-between text-muted-foreground">
            <span>{legend.low}</span>
            <span>{legend.high}</span>
          </div>
        </div>
      )}
      <ul className="flex flex-col gap-0.5">
        {legend.kind === "levels" &&
          legend.levels.map(({ label, colour }) => (
            <Swatch colour={colour} key={label} label={label} />
          ))}
        {colours.missing && <Swatch colour={MISSING} label="No value" />}
      </ul>
    </figure>
  );
}
