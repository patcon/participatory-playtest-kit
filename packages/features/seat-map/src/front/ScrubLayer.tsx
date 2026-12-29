import type { Size } from "@workspace/ui/hooks/use-element-size";
import type { Pointer, Scrub } from "../scrub.ts";
import { levelAt } from "../scrub.ts";
import type { Place } from "../spread.ts";
import { circleOnStage } from "./perspective.ts";

/** A person as drawn on the stage, in pixels. */
interface Dot {
  x: number;
  y: number;
  r: number;
}

/**
 * The circles lying on the map, in black or white to stand out from the theme's background, and over
 * each person on it, as much of the colour as their phone shows.
 */
export function ScrubLayer({
  scrub: { colour, radius, fade, glideMs },
  pointers,
  places,
  dots,
  size,
}: {
  scrub: Scrub;
  pointers: ReadonlyArray<Pointer>;
  /** Everyone on the flat map, which says how lit they are. */
  places: ReadonlyMap<string, Place>;
  /** Where they're drawn. */
  dots: ReadonlyMap<string, Dot>;
  size: Size;
}) {
  return (
    <g>
      {pointers.map(
        (pointer, i) =>
          pointer && (
            <polygon
              className="fill-foreground stroke-foreground"
              data-testid="scrub-circle"
              fillOpacity={0.08}
              // Circles have nothing to tell them apart by but their order.
              key={i}
              points={circleOnStage(pointer, radius)
                .map(({ x, y }) => `${x * size.width},${y * size.height}`)
                .join(" ")}
              strokeWidth={2}
            />
          ),
      )}
      {[...places].map(([id, place]) => {
        const dot = dots.get(id);
        return (
          dot && (
            <circle
              // Outlined, or white would be lost on a light background, and black on a dark one.
              className="stroke-foreground"
              cx={dot.x}
              cy={dot.y}
              fill={colour.hex}
              key={id}
              r={dot.r}
              style={{
                opacity: levelAt(place, pointers, { radius, fade }),
                transition: `opacity ${glideMs}ms linear`,
              }}
            />
          )
        );
      })}
    </g>
  );
}
