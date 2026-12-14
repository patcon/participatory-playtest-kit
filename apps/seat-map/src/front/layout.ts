import { forceCollide, forceLink, forceManyBody, forceSimulation } from "d3-force";
import type { Simulation, SimulationLinkDatum, SimulationNodeDatum } from "d3-force";
import { seededRandom } from "simulator";
import { offEdge } from "@workspace/ui/lib/edges";
import type { Bounds } from "@workspace/ui/lib/edges";
import type { Link } from "../../shared/seatMap.ts";

/** How a node comes in: from just off an edge, or already at its home. */
export type Arrival = "fly" | "place";

export interface LayoutNode extends SimulationNodeDatum {
  id: string;
  arrival: Arrival;
  /** Where it rests while unlinked, as a fraction of the width and height. */
  homeX: number;
  homeY: number;
  /** Where it's pulled: its home, or once linked, the centre of its group's homes. */
  targetX: number;
  targetY: number;
  /** How hard: firm while unlinked, weaker the more links it has. */
  pull: number;
}

type LayoutLink = SimulationLinkDatum<LayoutNode>;

/** The share of each side kept clear of homes. */
const PADDING = 0.08;
const HOME_PULL = 0.1;
const LINKED_PULL = 0.03;

function hash(id: string): number {
  let h = 2_166_136_261;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 16_777_619);
  }
  return h >>> 0;
}

/** A spot scattered over the stage, the same for an id every time. */
export function homeOf(id: string): Pick<LayoutNode, "homeX" | "homeY"> {
  const random = seededRandom(hash(id));
  return {
    homeX: PADDING + random() * (1 - 2 * PADDING),
    homeY: PADDING + random() * (1 - 2 * PADDING),
  };
}

/** Each id's group: everyone it reaches through links. */
function groups(ids: ReadonlyArray<string>, links: ReadonlyArray<Link>): Map<string, string> {
  const parent = new Map(ids.map((id) => [id, id]));
  const root = (id: string): string => {
    const up = parent.get(id)!;
    return up === id ? id : root(up);
  };
  for (const [a, b] of links) {
    parent.set(root(a), root(b));
  }
  return new Map(ids.map((id) => [id, root(id)]));
}

/**
 * The front's force layout, in the stage's pixels. Each node is pulled toward a home scattered
 * over the stage, firmly while it has no links, so the room starts spread out. Each link weakens
 * that pull and moves its target to the middle of its group's homes, so link and charge forces
 * draw linked people together where their group sits. Settings from the reaction canvas's graph.
 * The simulation starts stopped: call `restart()` to run it on a timer, or `tick()` to step it.
 */
export function seatLayout(bounds: Bounds) {
  let stage = bounds;
  const link = forceLink<LayoutNode, LayoutLink>()
    .id((node) => node.id)
    .distance(60);
  let pulled: Array<LayoutNode> = [];
  const home = Object.assign(
    (alpha: number) => {
      for (const node of pulled) {
        node.vx = (node.vx ?? 0) + (node.targetX * stage.width - node.x!) * node.pull * alpha;
        node.vy = (node.vy ?? 0) + (node.targetY * stage.height - node.y!) * node.pull * alpha;
      }
    },
    {
      initialize: (nodes: Array<LayoutNode>) => {
        pulled = nodes;
      },
    },
  );
  const simulation: Simulation<LayoutNode, LayoutLink> = forceSimulation<LayoutNode, LayoutLink>()
    .force("link", link)
    .force("charge", forceManyBody().strength(-120))
    .force("collide", forceCollide(14))
    .force("home", home)
    .stop();

  return {
    simulation,
    resize: (next: Bounds) => {
      stage = next;
    },
    /**
     * Takes the room's nodes and links, keeping every known node where it is. A new one comes in as
     * `arrive` says, from a random edge by `random`.
     */
    update: (
      nodes: ReadonlyArray<{ id: string }>,
      links: ReadonlyArray<Link>,
      arrive: Arrival,
      random: () => number,
    ) => {
      const known = new Map(simulation.nodes().map((node) => [node.id, node]));
      const ids = nodes.map(({ id }) => id);
      const here = new Set(ids);
      const linked = links.filter(([a, b]) => here.has(a) && here.has(b));
      const groupOf = groups(ids, linked);
      const linksOf = new Map<string, number>();
      for (const [a, b] of linked) {
        linksOf.set(a, (linksOf.get(a) ?? 0) + 1);
        linksOf.set(b, (linksOf.get(b) ?? 0) + 1);
      }
      const next = ids.map((id): LayoutNode => {
        const old = known.get(id);
        if (old) {
          return old;
        }
        const rest = homeOf(id);
        const at =
          arrive === "fly"
            ? offEdge(stage, random)
            : { x: rest.homeX * stage.width, y: rest.homeY * stage.height };
        return { id, arrival: arrive, ...rest, ...at, targetX: 0, targetY: 0, pull: HOME_PULL };
      });
      const centres = new Map<string, { x: number; y: number; n: number }>();
      for (const node of next) {
        const group = groupOf.get(node.id)!;
        const sum = centres.get(group) ?? { x: 0, y: 0, n: 0 };
        centres.set(group, { x: sum.x + node.homeX, y: sum.y + node.homeY, n: sum.n + 1 });
      }
      for (const node of next) {
        const count = linksOf.get(node.id) ?? 0;
        const centre = centres.get(groupOf.get(node.id)!)!;
        node.targetX = count === 0 ? node.homeX : centre.x / centre.n;
        node.targetY = count === 0 ? node.homeY : centre.y / centre.n;
        node.pull = count === 0 ? HOME_PULL : LINKED_PULL / count;
      }
      simulation.nodes(next);
      link.links(linked.map(([source, target]) => ({ source, target })));
      simulation.alpha(Math.max(simulation.alpha(), 0.3));
    },
  };
}

export type SeatLayout = ReturnType<typeof seatLayout>;
