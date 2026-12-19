import { dataColours } from "@workspace/ui/lib/data-colours";
import type { DataColours } from "@workspace/ui/lib/data-colours";
import type { RoomSnapshot } from "../feature.ts";

/** The colours the emcee picked for the front, over the people here, or null for none. */
export function frontColours({ config, inputs, participants }: RoomSnapshot): DataColours | null {
  // A room kept from before `frontColour` existed has none at all.
  const ref = config.frontColour ?? null;
  return (
    ref &&
    dataColours(
      inputs,
      ref,
      participants.map(({ id }) => id),
    )
  );
}
