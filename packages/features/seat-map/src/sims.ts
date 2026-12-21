import { useSyncExternalStore } from "react";
import { connectRoom } from "@workspace/room/client";
import { connectSims } from "@workspace/room/sims";
import type { RoomConnection } from "@workspace/room/client";
import { crowdsByKey } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { seatMap } from "./feature.ts";
import type { SeatMapTypes } from "./feature.ts";
import { seatMapCrowd, seating } from "./simulation/index.ts";
import type { SimPlan, SimRun } from "./simulation/index.ts";

type EmceeRoom = RoomConnection<SeatMapTypes, "emcee">;

const nodesOf = (room: EmceeRoom) => room.getSnapshot().view?.nodes;

function codeIn(room: EmceeRoom, pid: string) {
  return nodesOf(room)?.find((node) => node.id === pid)?.code;
}

/**
 * This page's sims for each session, and one emcee connection that tells them, and the toasts,
 * everyone's code. They outlive the pane that shows them, until stopped.
 */
const sessionSims = crowdsByKey(
  "seat-map",
  (uuid) => {
    const room = connectRoom<SeatMapTypes, "emcee">({
      feature: seatMap,
      session: uuid,
      role: "emcee",
    });
    let current: SimRun | undefined;
    const crowd = seatMapCrowd(
      connectSims(seatMap, uuid),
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
  },
  ({ crowd, room }) => {
    crowd.stop();
    room.close();
  },
);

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
