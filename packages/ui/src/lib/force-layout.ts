import { forceCollide, forceLink, forceManyBody, forceSimulation } from "d3-force";
import type { Simulation, SimulationLinkDatum, SimulationNodeDatum } from "d3-force";
import { seededRng } from "@workspace/datasets";
import { MARGIN, offEdge, towardNearestEdge } from "@workspace/ui/lib/edges";
import type { Bounds } from "@workspace/ui/lib/edges";

/** Two ids drawn together. */
export type Link = readonly [string, string];

/** A spot on the stage a node is held at, as fractions of its padded width and height: 0 is the left or the top. */
export interface Place {
  x: number;
  y: number;
  /** How big the node is there, and how much room it takes, next to 1 for one with no place. */
  scale?: number;
}

/** The nodes held at a place, by id. */
export type Places = ReadonlyMap<string, Place>;

const NO_PLACES: Places = new Map();

/**
 * How a node comes and goes: in from just off an edge and out by the nearest one, or placed at its
 * home and dropped where it is.
 */
export type Arrival = "fly" | "place";

export interface LayoutNode extends SimulationNodeDatum {
  id: string;
  arrival: Arrival;
  /** Where it rests while unlinked, as a fraction of the width and height. */
  homeX: number;
  homeY: number;
  /** Where it's pulled: its place, if it has one; else its home, or once linked, the centre of its group's homes. */
  targetX: number;
  targetY: number;
  /** How hard: firmest to a place, firm while unlinked, weaker the more links it has. */
  pull: number;
  /** How big it is, easing to `targetScale`, which its place says: 1 without one. */
  scale: number;
  targetScale: number;
  /** On the stage: from then on, the edges keep it there. A node flying in hasn't arrived yet. */
  arrived: boolean;
  /**
   * Gone from the room and on its way off the stage by the nearest edge, free of its home, links and
   * edges. It's forgotten once it's past the stage, or stays if it comes back first.
   */
  leaving: boolean;
}

type LayoutLink = SimulationLinkDatum<LayoutNode>;

/** The share of each side kept clear of homes and places. */
const PADDING = 0.08;
const HOME_PULL = 0.1;
const LINKED_PULL = 0.03;
/**
 * Firm enough to hold a corner against everyone's push, and gentle enough to glide to a new place in
 * the best part of a second. Any gentler, and people in a room of 200 jam as they pass each other.
 */
const PLACED_PULL = 0.3;
/** The share of the way to its new size a node goes each tick, to grow or shrink as it glides. */
const SCALE_EASE = 0.1;
/** How close to an edge, at full size, a node starts being pushed back, and how hard. */
const EDGE_ZONE = 40;
const EDGE_PUSH = 0.1;
/**
 * How hard a leaving node speeds up, in pixels per tick per tick: the counter's, at 60 ticks a second.
 * Fast enough that even on a 4K stage it's gone long before the heat its update gave has cooled.
 */
const DEPART_ACCELERATION = 0.4;

/** A node's radius in pixels, smaller only on a tiny stage. */
export function nodeRadius({ width, height }: Bounds): number {
  return Math.min(8, Math.max(4, Math.min(width, height) / 40));
}

/** How far from each edge a node's centre stays, so it's drawn whole. */
export const edgeMargin = (stage: Bounds) => nodeRadius(stage) + 4;

/** How big the forces are on this stage: 1 at 800 pixels across its shorter side. */
const sizeOf = ({ width, height }: Bounds) =>
  Math.min(1.5, Math.max(0.35, Math.min(width, height) / 800));

/** How far apart two linked nodes rest, in pixels, if nothing else pushes them. */
export const linkDistance = (stage: Bounds) => 60 * sizeOf(stage);

function hash(id: string): number {
  let h = 2_166_136_261;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 16_777_619);
  }
  return h >>> 0;
}

/** A spot scattered over the stage, the same for an id every time. */
export function homeOf(id: string): Pick<LayoutNode, "homeX" | "homeY"> {
  const random = seededRng(hash(id));
  return {
    homeX: padded(random()),
    homeY: padded(random()),
  };
}

/** A fraction of a side, inside its padding: where on the stage a home or a place is drawn. */
export const padded = (fraction: number) => PADDING + fraction * (1 - 2 * PADDING);

/** `padded`, undone: the place drawn at this fraction of the whole side. */
export const unpadded = (fraction: number) => (fraction - PADDING) / (1 - 2 * PADDING);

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

/** How many links each node has. */
function linkCounts(links: ReadonlyArray<Link>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [a, b] of links) {
    counts.set(a, (counts.get(a) ?? 0) + 1);
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  return counts;
}

/** Where the middle of each group's homes is. */
function groupCentres(
  nodes: ReadonlyArray<LayoutNode>,
  groupOf: ReadonlyMap<string, string>,
): Map<string, { x: number; y: number }> {
  const sums = new Map<string, { x: number; y: number; n: number }>();
  for (const node of nodes) {
    const group = groupOf.get(node.id)!;
    const sum = sums.get(group) ?? { x: 0, y: 0, n: 0 };
    sums.set(group, { x: sum.x + node.homeX, y: sum.y + node.homeY, n: sum.n + 1 });
  }
  return new Map([...sums].map(([group, { x, y, n }]) => [group, { x: x / n, y: y / n }]));
}

/**
 * Points each node at its target: one with a place at that, an unlinked one at its home, and a linked
 * one at the centre of its group's homes, pulled more gently the more links it has.
 */
function aim(
  nodes: ReadonlyArray<LayoutNode>,
  groupOf: ReadonlyMap<string, string>,
  linksOf: ReadonlyMap<string, number>,
  places: Places,
): void {
  const centres = groupCentres(nodes, groupOf);
  for (const node of nodes) {
    const place = places.get(node.id);
    node.targetScale = place?.scale ?? 1;
    if (place) {
      node.targetX = padded(place.x);
      node.targetY = padded(place.y);
      node.pull = PLACED_PULL;
      continue;
    }
    const count = linksOf.get(node.id) ?? 0;
    const home = { x: node.homeX, y: node.homeY };
    const target = count === 0 ? home : centres.get(groupOf.get(node.id)!)!;
    node.targetX = target.x;
    node.targetY = target.y;
    node.pull = count === 0 ? HOME_PULL : LINKED_PULL / count;
  }
}

/** Past the stage, by more than an arrival starts outside it. */
const pastStage = ({ x = 0, y = 0 }: LayoutNode, { width, height }: Bounds) =>
  x < -MARGIN || x > width + MARGIN || y < -MARGIN || y > height + MARGIN;

/**
 * The front's force layout, in the stage's pixels. Each node is pulled toward a home scattered
 * over the stage, firmly while it has no links, so the room starts spread out. Each link weakens
 * that pull and moves its target to the middle of its group's homes, so link and charge forces
 * draw linked people together where their group sits. A node given a place is pulled firmly there
 * instead, and links between two such don't pull, so new places make everyone glide. Settings from the reaction canvas's graph,
 * sized to the stage so a full room fits a phone. Once a node is on the stage, it's pushed back
 * from any edge it nears and never let past the margin. A node that leaves the room speeds off by
 * its nearest edge, and is forgotten once past it.
 * The simulation starts stopped: call `restart()` to run it on a timer, or the layout's `tick()` to
 * step it.
 */
export function forceLayout(bounds: Bounds) {
  let stage = bounds;
  const link = forceLink<LayoutNode, LayoutLink>().id((node) => node.id);
  const charge = forceManyBody<LayoutNode>();
  const collide = forceCollide<LayoutNode>();
  const size = () => {
    const k = sizeOf(stage);
    link.distance(linkDistance(stage));
    const room = Math.max(14 * k, nodeRadius(stage) + 2);
    charge.strength((node) => -120 * (k * node.targetScale) ** 2);
    collide.radius((node) => room * node.targetScale);
  };
  size();
  let staying: Array<LayoutNode> = [];
  /**
   * Each leaving node's way out, the edge it was nearest as it started to leave, and its own velocity:
   * only its departure moves it, however cool the simulation.
   */
  let leaving = new Map<LayoutNode, { dx: number; dy: number; vx: number; vy: number }>();
  const simulation: Simulation<LayoutNode, LayoutLink> = forceSimulation<LayoutNode, LayoutLink>()
    .force("link", link)
    .force("charge", charge)
    .force("collide", collide)
    .force("home", (alpha: number) => {
      for (const node of staying) {
        node.vx = (node.vx ?? 0) + (node.targetX * stage.width - node.x!) * node.pull * alpha;
        node.vy = (node.vy ?? 0) + (node.targetY * stage.height - node.y!) * node.pull * alpha;
      }
    })
    .force("scale", () => {
      for (const node of staying) {
        node.scale += (node.targetScale - node.scale) * SCALE_EASE;
      }
    })
    .force("edges", (alpha: number) => {
      const margin = edgeMargin(stage);
      const zone = EDGE_ZONE * sizeOf(stage);
      const keep = 1 - simulation.velocityDecay();
      const within = (at: number, extent: number) => at >= margin && at <= extent - margin;
      /** The velocity along one axis: pushed from a near edge, and stopped short of the margin. */
      const bounded = (at: number, v: number, extent: number) => {
        const fromLow = at - margin;
        const fromHigh = extent - margin - at;
        const pushed =
          v + (Math.max(0, zone - fromLow) - Math.max(0, zone - fromHigh)) * EDGE_PUSH * alpha;
        return Math.min((extent - margin - at) / keep, Math.max((margin - at) / keep, pushed));
      };
      for (const node of staying) {
        node.arrived ||= within(node.x!, stage.width) && within(node.y!, stage.height);
        if (node.arrived) {
          node.vx = bounded(node.x!, node.vx ?? 0, stage.width);
          node.vy = bounded(node.y!, node.vy ?? 0, stage.height);
        }
      }
    })
    // Last, so it has the final say: whatever the others pushed, a leaving node moves at its own
    // velocity, given back the drag the tick is about to take.
    .force("depart", () => {
      const keep = 1 - simulation.velocityDecay();
      for (const [node, own] of leaving) {
        const { dx, dy } = own;
        // Speeds up toward the edge, undragged, while any drift along it dies away as it would have.
        own.vx = dx === 0 ? own.vx * keep : own.vx + dx * DEPART_ACCELERATION;
        own.vy = dy === 0 ? own.vy * keep : own.vy + dy * DEPART_ACCELERATION;
        node.vx = own.vx / keep;
        node.vy = own.vy / keep;
      }
    })
    .stop();

  const departing = (node: LayoutNode) => ({
    ...towardNearestEdge({ x: node.x!, y: node.y! }, stage),
    vx: node.vx ?? 0,
    vy: node.vy ?? 0,
  });
  const seat = (nodes: Array<LayoutNode>) => {
    staying = nodes.filter((node) => !node.leaving);
    leaving = new Map(
      nodes.flatMap((node) => (node.leaving ? [[node, leaving.get(node) ?? departing(node)]] : [])),
    );
    simulation.nodes(nodes);
  };
  /** Forgets each leaving node that's past the stage. */
  const prune = () => {
    if ([...leaving.keys()].some((node) => pastStage(node, stage))) {
      seat(simulation.nodes().filter((node) => !(node.leaving && pastStage(node, stage))));
    }
  };
  simulation.on("tick.prune", prune);

  return {
    simulation,
    /** Steps the simulation `ticks` times, as its timer would. */
    tick: (ticks = 1) => {
      for (let i = 0; i < ticks; i++) {
        simulation.tick();
        prune();
      }
    },
    /** Steps the simulation until it has cooled, for a layout shown only as it ends up. */
    settle: () => {
      while (simulation.alpha() >= simulation.alphaMin()) {
        simulation.tick();
        prune();
      }
    },
    resize: (next: Bounds) => {
      stage = next;
      size();
    },
    /**
     * Takes the room's nodes and links, keeping every known node where it is. A new one comes in, and
     * one no longer here goes, as `motion` says, a new one from a random edge by `random`. One that
     * comes back while it's leaving turns round and stays. A node in `places` is held there.
     */
    update: (
      nodes: ReadonlyArray<{ id: string }>,
      links: ReadonlyArray<Link>,
      motion: Arrival,
      random: () => number,
      places: Places = NO_PLACES,
    ) => {
      const known = new Map(simulation.nodes().map((node) => [node.id, node]));
      const ids = nodes.map(({ id }) => id);
      const here = new Set(ids);
      const linked = links.filter(([a, b]) => here.has(a) && here.has(b));
      const groupOf = groups(ids, linked);
      const next = ids.map((id): LayoutNode => {
        const old = known.get(id);
        if (old) {
          if (old.leaving) {
            Object.assign(old, { leaving: false, arrived: false });
          }
          return old;
        }
        const rest = homeOf(id);
        const place = places.get(id);
        const start = place
          ? { x: padded(place.x), y: padded(place.y) }
          : { x: rest.homeX, y: rest.homeY };
        const at =
          motion === "fly"
            ? offEdge(stage, random)
            : { x: start.x * stage.width, y: start.y * stage.height };
        return {
          id,
          arrival: motion,
          ...rest,
          ...at,
          targetX: 0,
          targetY: 0,
          pull: HOME_PULL,
          scale: place?.scale ?? 1,
          targetScale: 1,
          arrived: motion === "place",
          leaving: false,
        };
      });
      const gone = motion === "fly" ? simulation.nodes().filter((node) => !here.has(node.id)) : [];
      for (const node of gone) {
        node.leaving = true;
      }
      aim(next, groupOf, linkCounts(linked), places);
      seat([...next, ...gone]);
      link.links(
        linked.flatMap(([source, target]) =>
          places.has(source) && places.has(target) ? [] : [{ source, target }],
        ),
      );
      simulation.alpha(Math.max(simulation.alpha(), 0.3));
    },
  };
}

export type ForceLayout = ReturnType<typeof forceLayout>;
