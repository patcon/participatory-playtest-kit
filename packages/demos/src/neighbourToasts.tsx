import type { Direction } from "@workspace/seat-map/simulation";
import { useSeatMapSims } from "@workspace/seat-map/sims";
import { PERSON } from "@workspace/seat-map/tools";
import { useStickyToast } from "./hooks/effects/useStickyToast.ts";

const WHERE: Record<Direction, string> = {
  front: "In front of you",
  behind: "Behind you",
  left: "On your left",
  right: "On your right",
};

/** Bottom of the stack first: the newest toast is on top, and the sims enter in front, then right, by default. */
const STACK: ReadonlyArray<Direction> = ["behind", "left", "right", "front"];

/** One direction's toast, kept up while its sim has a code, and updated in place by its fixed id. */
function NeighbourToast({ way, code }: { way: Direction; code: string | undefined }) {
  useStickyToast(
    `seat-map.neighbour.${way}`,
    code === undefined ? undefined : `${WHERE[way]}: ${code}`,
  );
  return null;
}

/**
 * A toast for each way there's a sim beside the person, with its code, or both when two are as near, so
 * the person can enter it on the phone. Sims join in any order, so each toast waits for those beneath it in the stack. They
 * go when the sims stop.
 */
export function NeighbourToasts({ uuid }: { uuid: string }) {
  const { seats, codeOf } = useSeatMapSims(uuid);
  const seated = STACK.flatMap((way) => {
    const pids = seats?.toward(PERSON, way) ?? [];
    const codes = pids.flatMap((pid) => codeOf(pid) ?? []);
    return pids.length === 0
      ? []
      : [{ way, code: codes.length === pids.length ? codes.join(" or ") : undefined }];
  });
  const waiting = seated.findIndex(({ code }) => code === undefined);
  const ready = new Map(
    seated.slice(0, waiting === -1 ? undefined : waiting).map(({ way, code }) => [way, code]),
  );
  return STACK.map((way) => <NeighbourToast code={ready.get(way)} key={way} way={way} />);
}
