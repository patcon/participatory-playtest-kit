import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Size } from "@workspace/ui/hooks/use-element-size";
import type { FrontView, Link } from "../../feature.ts";
import { seatLayout } from "../../front/layout.ts";
import type { Arrival, SeatLayout } from "../../front/layout.ts";

export interface Placed {
  x: number;
  y: number;
  arrival: Arrival;
}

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
export function useSeatLayout(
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
