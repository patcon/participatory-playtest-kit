import type { Size } from "@workspace/ui/hooks/use-element-size";
import { useSprung } from "../hooks/effects/useSprung.ts";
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

interface CircleProps {
  at: Place;
  radius: number;
  size: Size;
}

function Circle({ at, radius, size }: CircleProps) {
  return (
    <polygon
      className="fill-foreground stroke-foreground"
      data-testid="scrub-circle"
      fillOpacity={0.08}
      points={circleOnStage(at, radius)
        .map(({ x, y }) => `${x * size.width},${y * size.height}`)
        .join(" ")}
      strokeWidth={2}
    />
  );
}

/**
 * The circles lying on the map, in black or white to stand out from the theme's background, and over
 * each person on it, as much of the colour as their phone shows.
 */
export function ScrubLayer({
  scrub: { colour, radius, fade, glideMs },
  own,
  others,
  places,
  dots,
  size,
}: {
  scrub: Scrub;
  /** This screen's circle, drawn as it moves. */
  own: Pointer;
  /** Other screens', by connection id. */
  others: ReadonlyMap<string, Pointer>;
  /** Everyone on the flat map, which says how lit they are. */
  places: ReadonlyMap<string, Place>;
  /** Where they're drawn. */
  dots: ReadonlyMap<string, Dot>;
  size: Size;
}) {
  const pointers = [own, ...others.values()];
  const sprung = useSprung(others);
  return (
    <g>
      {own && <Circle at={own} radius={radius} size={size} />}
      {[...sprung].map(([id, at]) => (
        <Circle at={at} key={id} radius={radius} size={size} />
      ))}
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
