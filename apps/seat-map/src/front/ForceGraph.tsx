import { useEffect, useRef, useState } from "react";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import type { Simulation, SimulationLinkDatum, SimulationNodeDatum } from "d3-force";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import type { FrontView, Link } from "../../shared/seatMap.ts";

interface GraphNode extends SimulationNodeDatum {
  id: string;
}

type GraphLink = SimulationLinkDatum<GraphNode>;

const NODE_RADIUS = 8;
const FLASH_MS = 1500;

type Positions = ReadonlyMap<string, { x: number; y: number }>;

function placed(nodes: ReadonlyArray<GraphNode>): Positions {
  return new Map(
    nodes.flatMap(({ id, x, y }) => (x === undefined || y === undefined ? [] : [[id, { x, y }]])),
  );
}

/** Flashes a new link once, as it mounts: SMIL's clock starts with the page, so it can't. */
function flash(line: SVGLineElement | null) {
  line?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], {
    duration: FLASH_MS,
    fill: "forwards",
  });
}

const linkKey = ([a, b]: Link) => `${a}|${b}`;

/**
 * A d3-force layout that keeps each node's position as nodes and links arrive, so the map grows
 * in place rather than starting over. Settings from the reaction canvas's neighbour graph.
 */
function useForceLayout(nodes: FrontView["nodes"], links: ReadonlyArray<Link>) {
  const [positions, setPositions] = useState<Positions>(new Map());
  const simulation = useRef<Simulation<GraphNode, GraphLink> | undefined>(undefined);

  useEffect(() => {
    const sim = forceSimulation<GraphNode, GraphLink>()
      .force(
        "link",
        forceLink<GraphNode, GraphLink>()
          .id((node) => node.id)
          .distance(60),
      )
      .force("charge", forceManyBody().strength(-120))
      .force("x", forceX(0).strength(0.07))
      .force("y", forceY(0).strength(0.07))
      .force("collide", forceCollide(14))
      .on("tick", () => setPositions(placed(sim.nodes())));
    simulation.current = sim;
    return () => {
      sim.stop();
      simulation.current = undefined;
    };
  }, []);

  useEffect(() => {
    const sim = simulation.current;
    if (!sim) {
      return;
    }
    const known = new Map(sim.nodes().map((node) => [node.id, node]));
    const next = new Map(nodes.map(({ id }) => [id, known.get(id) ?? { id }]));
    sim.nodes([...next.values()]);
    sim
      .force<ReturnType<typeof forceLink<GraphNode, GraphLink>>>("link")
      ?.links(
        links.flatMap(([source, target]) =>
          next.has(source) && next.has(target) ? [{ source, target }] : [],
        ),
      );
    sim.alpha(Math.max(sim.alpha(), 0.3)).restart();
  }, [nodes, links]);

  return positions;
}

/**
 * The room's map as it forms: a node per person, greyed once they've left, and a line for each
 * link, which flashes as it's made. It fills what holds it, centred.
 */
export function ForceGraph({ nodes, links }: FrontView) {
  const [ref, { width, height }] = useElementSize();
  const positions = useForceLayout(nodes, links);
  const [atFirstView] = useState(() => new Set(links.map(linkKey)));
  const at = (id: string) => positions.get(id);
  return (
    <div className="absolute inset-0" ref={ref}>
      <svg
        aria-label={`${nodes.length} people, ${links.length} links`}
        className="size-full"
        role="img"
        viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
      >
        <g className="stroke-muted-foreground/60" strokeWidth={1.5}>
          {links.map((link) => {
            const [a, b] = [at(link[0]), at(link[1])];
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
            const node = at(id);
            return node === undefined ? null : (
              <circle
                className={present ? "fill-primary" : "fill-muted-foreground/30"}
                cx={node.x}
                cy={node.y}
                key={id}
                r={NODE_RADIUS}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}
