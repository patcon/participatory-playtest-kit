import type { RoomStatus } from "@workspace/room/client";
import { ArrangeControls } from "../ArrangeControls.tsx";
import { ConfirmButton } from "../ConfirmButton.tsx";
import type { EmceeAction, EmceeView } from "../feature.ts";
import { plural } from "../plural.ts";

/** Buttons to arrange the front's map, to take off it those who've left, and to start it again. */
export function MappingControls({
  view,
  status,
  act,
}: {
  view: EmceeView;
  status: RoomStatus;
  act: (action: EmceeAction) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <ArrangeControls large onArrange={act} status={status} view={view} />
      <div className="grid grid-cols-2 gap-2">
        <ConfirmButton
          description="This clears everyone's links and forgets anyone who's left, to start the map again. People keep their codes."
          disabled={status !== "open"}
          label="Reset connections"
          onConfirm={() => act({ type: "reset" })}
        />
        <ConfirmButton
          description={`${plural(view.inactive, "person has", "people have")} left. This removes them from the front, and keeps their connections in case they rejoin.`}
          disabled={status !== "open" || view.inactive === 0}
          label="Reset participants"
          onConfirm={() => act({ type: "clear" })}
        />
      </div>
    </div>
  );
}
