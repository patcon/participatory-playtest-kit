import { useEffect, useEffectEvent } from "react";
import type { Corners } from "../../feature.ts";
import { nearestWayRound } from "../../spread.ts";

/**
 * Answers the room, which has `found` who's in the corners but can't see the map, with the way round
 * that moves them least from where they're drawn here. Every view until the room takes one asks again,
 * so an answer lost with the connection isn't missed.
 */
export function useFacing(
  found: Corners | undefined,
  positions: ReadonlyMap<string, { x: number; y: number }>,
  size: { width: number; height: number },
  onFace: (corners: Corners) => void,
) {
  const drawn = positions.size > 0;
  const answer = useEffectEvent((corners: Corners) => {
    // One who's only just back on the front may not be drawn yet: from the middle of the others, they sway it no way.
    const shown = corners.flatMap((id) => positions.get(id) ?? []);
    const middle = (side: "x" | "y") =>
      shown.reduce((sum, at) => sum + at[side], 0) / Math.max(1, shown.length);
    const unseen = { x: middle("x"), y: middle("y") };
    onFace(nearestWayRound(corners, (id) => positions.get(id) ?? unseen, size));
  });
  useEffect(() => {
    if (found && drawn) {
      answer(found);
    }
  }, [found, drawn]);
}
