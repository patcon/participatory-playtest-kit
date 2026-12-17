import { useMemo } from "react";
import { fadesOut, useForceLayout } from "@workspace/ui/hooks/effects/use-force-layout";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import { nodeRadius } from "@workspace/ui/lib/force-layout";
import type { ParticipantSummary } from "../feature.ts";
import { foundLinks } from "./foundLinks.ts";

const FADE_MS = 500;

/** A person's dot: whether they've found their group, and their data colour, if any. */
interface Dot {
  id: string;
  found: boolean;
  fill: string | undefined;
}

/** Fades in a dot that appears at its home rather than flying in. */
function fadeIn(circle: SVGCircleElement | null) {
  circle?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
}

/** A dot's look: lit once found; with data colours, its own fill, faded until found. */
function dotStyle({ found, fill }: Dot) {
  if (fill === undefined) {
    return {
      className: found
        ? "fill-primary transition-colors"
        : "fill-muted-foreground/50 transition-colors",
    };
  }
  return {
    className: `transition-[fill,opacity] ${found ? "opacity-100" : "opacity-40"}`,
    style: { fill },
  };
}

/**
 * A dot per person here: flying in to a spot of their own as they join, drawn together with the
 * others in their group who have found each other, lit once they have, and flying off as they leave,
 * looking as they last did. Given `fills`, each dot takes its person's colour, and found shows as
 * full rather than faded. It fills what holds it.
 */
export function FoundField({
  participants,
  fills,
}: {
  participants: ReadonlyArray<ParticipantSummary>;
  fills?: ReadonlyMap<string, string>;
}) {
  const [ref, size] = useElementSize();
  const links = useMemo(() => foundLinks(participants), [participants]);
  const linked = useMemo(() => new Set(links.flat()), [links]);
  const dots = useMemo(
    () => participants.map(({ id }): Dot => ({ id, found: linked.has(id), fill: fills?.get(id) })),
    [participants, linked, fills],
  );
  const positions = useForceLayout(dots, links, size);
  const radius = nodeRadius(size);
  return (
    <div className="absolute inset-0" ref={ref}>
      <svg
        aria-label={`${participants.length} people, ${linked.size} found their group`}
        className="size-full"
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <g className="stroke-background" strokeWidth={1.5}>
          {[...positions].map(([id, { x, y, arrival, leaving, node }]) => {
            const look = dotStyle(node);
            return (
              <circle
                {...look}
                className={leaving ? `${look.className} ${fadesOut}` : look.className}
                cx={x}
                cy={y}
                key={id}
                r={radius}
                ref={arrival === "place" ? fadeIn : undefined}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}
