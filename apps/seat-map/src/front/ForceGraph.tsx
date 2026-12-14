import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import type { Size } from "@workspace/ui/hooks/use-element-size";
import type { FrontView, Link } from "../../shared/seatMap.ts";
import { nodeRadius, seatLayout } from "./layout.ts";
import type { Arrival, SeatLayout } from "./layout.ts";

const FLASH_MS = 1500;
const FADE_MS = 500;

interface Placed {
  x: number;
  y: number;
  arrival: Arrival;
}

/** Flashes a new link once, as it mounts: SMIL's clock starts with the page, so it can't. */
function flash(line: SVGLineElement | null) {
  line?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], {
    duration: FLASH_MS,
    fill: "forwards",
  });
}

/** Fades in a node that appears at its home rather than flying in. */
function fadeIn(circle: SVGCircleElement | null) {
  circle?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
}

const linkKey = ([a, b]: Link) => `${a}|${b}`;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const placed = (layout: SeatLayout): ReadonlyMap<string, Placed> =>
  new Map(
    layout.simulation.nodes().map(({ id, x = 0, y = 0, arrival }) => [id, { x, y, arrival }]),
  );

/**
 * Runs `seatLayout` on the stage once it has a size, and its positions on each tick. A resize steps
 * it once before the stage is painted, so no one is drawn past the new edges. Nodes in the first
 * view appear at their homes; later ones fly in from an edge, unless motion is reduced.
 */
function useSeatLayout(
  nodes: FrontView["nodes"],
  links: ReadonlyArray<Link>,
  { width, height }: Size,
): ReadonlyMap<string, Placed> {
  const [positions, setPositions] = useState<ReadonlyMap<string, Placed>>(new Map());
  const layout = useRef<SeatLayout | undefined>(undefined);
  const sized = width > 0 && height > 0;

  useEffect(
    () => () => {
      layout.current?.simulation.stop();
    },
    [],
  );

  useLayoutEffect(() => {
    const current = layout.current;
    if (!sized) {
      return;
    }
    if (current) {
      current.resize({ width, height });
      current.simulation.alpha(Math.max(current.simulation.alpha(), 0.3)).tick();
      setPositions(placed(current));
      current.simulation.restart();
      return;
    }
    const created = seatLayout({ width, height });
    created.simulation.on("tick", () => setPositions(placed(created)));
    layout.current = created;
  }, [sized, width, height]);

  useEffect(() => {
    const current = layout.current;
    if (!sized || !current) {
      return;
    }
    const first = current.simulation.nodes().length === 0;
    current.update(nodes, links, first || reducedMotion() ? "place" : "fly", Math.random);
    current.simulation.restart();
  }, [sized, nodes, links]);

  return positions;
}

/**
 * The room's map as it forms: a node per person, spread over the stage while unlinked and drawn
 * together as links form, greyed once they've left, and a line for each link, which flashes as
 * it's made. It fills what holds it.
 */
export function ForceGraph({ nodes, links }: FrontView) {
  const [ref, size] = useElementSize();
  const positions = useSeatLayout(nodes, links, size);
  const radius = nodeRadius(size);
  const [atFirstView] = useState(() => new Set(links.map(linkKey)));
  return (
    <div className="absolute inset-0" ref={ref}>
      <svg
        aria-label={`${nodes.length} people, ${links.length} links`}
        className="size-full"
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <g className="stroke-muted-foreground/60" strokeWidth={1.5}>
          {links.map((link) => {
            const [a, b] = [positions.get(link[0]), positions.get(link[1])];
            if (a === undefined || b === undefined) {
              return null;
            }
            const line = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
            return (
              <g key={linkKey(link)}>
                <line {...line} />
                {!atFirstView.has(linkKey(link)) && (
                  <line
                    {...line}
                    className="stroke-amber-400"
                    opacity={0}
                    ref={flash}
                    strokeWidth={4}
                  />
                )}
              </g>
            );
          })}
        </g>
        <g className="stroke-background" strokeWidth={1.5}>
          {nodes.map(({ id, present }) => {
            const node = positions.get(id);
            return node === undefined ? null : (
              <circle
                className={present ? "fill-primary" : "fill-muted-foreground/30"}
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
