import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Size } from "@workspace/ui/hooks/use-element-size";
import { forceLayout } from "../../lib/force-layout.ts";
import type { Arrival, ForceLayout, Link } from "../../lib/force-layout.ts";

export interface Placed {
  x: number;
  y: number;
  arrival: Arrival;
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const placed = (layout: ForceLayout): ReadonlyMap<string, Placed> =>
  new Map(
    layout.simulation.nodes().map(({ id, x = 0, y = 0, arrival }) => [id, { x, y, arrival }]),
  );

/**
 * Runs `forceLayout` on the stage once it has a size, and its positions on each tick. A resize steps
 * it once before the stage is painted, so no one is drawn past the new edges. Nodes in the first
 * view appear at their homes; later ones fly in from an edge, unless motion is reduced.
 */
export function useForceLayout(
  nodes: ReadonlyArray<{ id: string }>,
  links: ReadonlyArray<Link>,
  { width, height }: Size,
): ReadonlyMap<string, Placed> {
  const [positions, setPositions] = useState<ReadonlyMap<string, Placed>>(new Map());
  const layout = useRef<ForceLayout | undefined>(undefined);
  const laidOut = useRef(false);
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
    const created = forceLayout({ width, height });
    created.simulation.on("tick", () => setPositions(placed(created)));
    layout.current = created;
  }, [sized, width, height]);

  useEffect(() => {
    const current = layout.current;
    if (!sized || !current) {
      return;
    }
    const first = !laidOut.current;
    laidOut.current = true;
    current.update(nodes, links, first || reducedMotion() ? "place" : "fly", Math.random);
    current.simulation.restart();
  }, [sized, nodes, links]);

  return positions;
}
