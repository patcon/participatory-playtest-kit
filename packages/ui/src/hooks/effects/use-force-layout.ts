import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Size } from "@workspace/ui/hooks/use-element-size";
import { forceLayout } from "../../lib/force-layout.ts";
import type { Arrival, ForceLayout, Link, Places } from "../../lib/force-layout.ts";

/** A node on the stage, with the node as it was last given, so one that's leaving keeps its look. */
export interface Placed<T> {
  x: number;
  y: number;
  /** How big to draw it, next to 1 for a node with no place. */
  scale: number;
  arrival: Arrival;
  /** Gone from the room: flying off the stage, or with reduced motion, fading out where it was. */
  leaving: boolean;
  node: T;
}

/** How long a node takes to fade out with reduced motion. */
const FADE_MS = 500;
/** A leaving node's mark: with reduced motion, it fades out where it is while the hook keeps it. */
export const fadesOut =
  "motion-reduce:opacity-0 motion-reduce:transition-opacity motion-reduce:duration-500";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const NO_PLACES: Places = new Map();

/** Whether both hold the same nodes at the same places: each view from the room makes new ones. */
const samePlaces = (a: Places, b: Places) =>
  a.size === b.size &&
  [...a].every(([id, { x, y, scale }]) => {
    const other = b.get(id);
    return other?.x === x && other.y === y && other.scale === scale;
  });

/** Runs the layout from here, or if its places have `moved` with reduced motion, draws only how it ends up. */
function show(layout: ForceLayout, moved: boolean, draw: () => void) {
  if (moved && reducedMotion()) {
    layout.settle();
    draw();
  } else {
    layout.simulation.restart();
  }
}

/**
 * Every node on the stage, the layout's or fading out of it, in the order each was first given, so
 * none is moved in the page (which would cut its fade short). Forgets any given node in neither.
 */
function placed<T>(
  layout: ForceLayout,
  given: Map<string, T>,
  fading: ReadonlyMap<string, Placed<T>>,
): ReadonlyMap<string, Placed<T>> {
  const laidOut = new Map(layout.simulation.nodes().map((node) => [node.id, node]));
  const out = new Map<string, Placed<T>>();
  for (const [id, node] of given) {
    const at = laidOut.get(id);
    const fade = fading.get(id);
    if (at) {
      out.set(id, {
        x: at.x ?? 0,
        y: at.y ?? 0,
        scale: at.scale,
        arrival: at.arrival,
        leaving: at.leaving,
        node,
      });
    } else if (fade) {
      out.set(id, fade);
    } else {
      given.delete(id);
    }
  }
  return out;
}

/**
 * Runs `forceLayout` on the stage once it has a size, and its positions on each tick. A resize steps
 * it once before the stage is painted, so no one is drawn past the new edges. Nodes in the first
 * view appear at their homes; later ones fly in from an edge, and those that go fly off by the
 * nearest, unless motion is reduced, when they appear at their homes and fade out where they were.
 * Nodes in `places` are held there, and glide when it changes; with reduced motion, everyone is drawn
 * where they end up. Every new `places`, `nodes` or `links` warms the layout, so pass the same ones
 * until they change.
 */
export function useForceLayout<T extends { id: string }>(
  nodes: ReadonlyArray<T>,
  links: ReadonlyArray<Link>,
  { width, height }: Size,
  places: Places = NO_PLACES,
): ReadonlyMap<string, Placed<T>> {
  const [positions, setPositions] = useState<ReadonlyMap<string, Placed<T>>>(new Map());
  const layout = useRef<ForceLayout | undefined>(undefined);
  const laidOut = useRef(false);
  const lastPlaces = useRef(NO_PLACES);
  const given = useRef(new Map<string, T>());
  const fading = useRef(new Map<string, Placed<T>>());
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
      current.simulation.alpha(Math.max(current.simulation.alpha(), 0.3));
      current.tick();
      setPositions(placed(current, given.current, fading.current));
      current.simulation.restart();
      return;
    }
    const created = forceLayout({ width, height });
    created.simulation.on("tick", () =>
      setPositions(placed(created, given.current, fading.current)),
    );
    layout.current = created;
  }, [sized, width, height]);

  useEffect(() => {
    const current = layout.current;
    if (!sized || !current) {
      return;
    }
    const first = !laidOut.current;
    laidOut.current = true;
    const motion = first || reducedMotion() ? "place" : "fly";
    if (motion === "place") {
      const here = new Set(nodes.map(({ id }) => id));
      for (const [id, at] of placed(current, given.current, fading.current)) {
        if (here.has(id) || at.leaving) {
          continue;
        }
        const fade = { ...at, leaving: true };
        fading.current.set(id, fade);
        setTimeout(() => {
          if (fading.current.get(id) === fade) {
            fading.current.delete(id);
            setPositions(placed(current, given.current, fading.current));
          }
        }, FADE_MS);
      }
    }
    for (const node of nodes) {
      given.current.set(node.id, node);
    }
    current.update(nodes, links, motion, Math.random, places);
    const moved = !samePlaces(places, lastPlaces.current);
    lastPlaces.current = places;
    show(current, moved, () => setPositions(placed(current, given.current, fading.current)));
  }, [sized, nodes, links, places]);

  return positions;
}
