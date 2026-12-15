import { useMemo } from "react";
import { useForceLayout } from "@workspace/ui/hooks/effects/use-force-layout";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import { nodeRadius } from "@workspace/ui/lib/force-layout";
import type { ParticipantSummary } from "../feature.ts";
import { foundLinks } from "./foundLinks.ts";

const FADE_MS = 500;

/** Fades in a dot that appears at its home rather than flying in. */
function fadeIn(circle: SVGCircleElement | null) {
  circle?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
}

/**
 * A dot per person here: flying in to a spot of their own as they join, and drawn together with the
 * others in their group who have found each other, lit once they have. It fills what holds it.
 */
export function FoundField({ participants }: { participants: ReadonlyArray<ParticipantSummary> }) {
  const [ref, size] = useElementSize();
  const links = useMemo(() => foundLinks(participants), [participants]);
  const positions = useForceLayout(participants, links, size);
  const radius = nodeRadius(size);
  const linked = new Set(links.flat());
  return (
    <div className="absolute inset-0" ref={ref}>
      <svg
        aria-label={`${participants.length} people, ${linked.size} found their group`}
        className="size-full"
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <g className="stroke-background" strokeWidth={1.5}>
          {participants.map(({ id }) => {
            const node = positions.get(id);
            return node === undefined ? null : (
              <circle
                className={
                  linked.has(id)
                    ? "fill-primary transition-colors"
                    : "fill-muted-foreground/50 transition-colors"
                }
                cx={node.x}
                cy={node.y}
                key={id}
                r={radius}
                ref={node.arrival === "place" ? fadeIn : undefined}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}
