import { useSyncExternalStore } from "react";
import { connectRoom } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import { crowdsByKey } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { seatMap } from "seat-map/feature";
import type { SeatMapTypes } from "seat-map/feature";
import { connectSeatMap, seatMapCrowd, seating } from "seat-map/simulation";
import type { SimPlan, SimRun } from "seat-map/simulation";

type EmceeRoom = RoomConnection<SeatMapTypes, "emcee">;

const nodesOf = (room: EmceeRoom) => room.getSnapshot().view?.nodes;

function codeIn(room: EmceeRoom, pid: string) {
  return nodesOf(room)?.find((node) => node.id === pid)?.code;
}

/**
 * This page's sims for each session, and one emcee connection that tells them, and the toasts,
 * everyone's code. They outlive the pane that shows them, until stopped.
 */
const sessionSims = crowdsByKey((uuid) => {
  const room = connectRoom<SeatMapTypes, "emcee">({
    feature: seatMap,
    session: uuid,
    role: "emcee",
  });
  let current: SimRun | undefined;
  const crowd = seatMapCrowd(
    connectSeatMap(uuid),
    () => current!,
    (pid) => codeIn(room, pid),
  );
  return {
    crowd,
    room,
    run: () => current,
    start: (plan: SimPlan, person: string) => {
      current = { plan, person };
      crowd.start(plan.rows * plan.cols - 1);
    },
  };
});

/**
 * The session's sims, where each sits while they run, and everyone's codes. Reading them doesn't
 * own them, so hiding the pane leaves them running.
 */
export function useSeatMapSims(uuid: string) {
  const { crowd, room, run, start } = sessionSims(uuid);
  const state = useCrowd(crowd);
  useSyncExternalStore(room.subscribe, () => nodesOf(room));
  const current = run();
  return {
    ...state,
    seats: current && state.running ? seating(current.plan, current.person, state.ids) : undefined,
    codeOf: (pid: string) => codeIn(room, pid),
    start,
    stop: () => crowd.stop(),
  };
}
