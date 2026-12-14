import { useEffect } from "react";
import { toast } from "@workspace/ui/components/toast";
import { DIRECTIONS } from "@workspace/seat-map/simulation";
import type { Direction } from "@workspace/seat-map/simulation";
import { useSeatMapSims } from "@workspace/seat-map/sims";

const WHERE: Record<Direction, string> = {
  front: "In front of you",
  behind: "Behind you",
  left: "On your left",
  right: "On your right",
};

/** One direction's toast, kept up while its sim has a code, and updated in place by its fixed id. */
function NeighbourToast({ way, code }: { way: Direction; code: string | undefined }) {
  useEffect(() => {
    const id = `seat-map.neighbour.${way}`;
    if (code === undefined) {
      toast.dismiss(id);
    } else {
      toast({ id, title: `${WHERE[way]}: ${code}`, duration: Infinity });
    }
  }, [way, code]);
  return null;
}

function Neighbours({ uuid }: { uuid: string }) {
  const { seats, codeOf } = useSeatMapSims(uuid);
  return DIRECTIONS.map((way) => {
    const seat = seats?.toward(seats.person, way);
    const pid = seat && seats?.pidAt(seat);
    return <NeighbourToast code={pid && codeOf(pid)} key={way} way={way} />;
  });
}

/**
 * On `/:uuid/demo`, a toast for each sim seated around the person, with its code, so the person
 * can enter it on the phone. They go when the sims stop.
 */
export function NeighbourToasts() {
  const [uuid, page, ...rest] = location.pathname.split("/").filter(Boolean);
  return uuid !== undefined && page === "demo" && rest.length === 0 ? (
    <Neighbours uuid={uuid} />
  ) : null;
}
