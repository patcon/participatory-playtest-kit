import { useSyncExternalStore } from "react";
import { connectRoom } from "@workspace/room/client";
import type { RoomConnection } from "@workspace/room/client";
import { crowdsByKey } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { matchmaking } from "./feature.ts";
import type { MatchmakingTypes, RoomSnapshot } from "./feature.ts";
import { MAX_SIMS, connectMatchmaking, matchmakingCrowd } from "./simulation/index.ts";

type EmceeRoom = RoomConnection<MatchmakingTypes, "emcee">;

const clamp = (count: number) => Math.max(0, Math.min(MAX_SIMS, count));

const statusIn = (room: EmceeRoom, id: string) =>
  room.getSnapshot().view?.participants.find((p) => p.id === id)?.status;

/**
 * This page's sims for each session, the switches the Simulator pane sets, and one emcee
 * connection that tells each sim where the room has it. They outlive the pane that shows them.
 */
const sessionSims = crowdsByKey((uuid) => {
  const room = connectRoom<MatchmakingTypes, "emcee">({
    feature: matchmaking,
    session: uuid,
    role: "emcee",
  });
  const taps = new Set<string>();
  const settings = { autoConfirm: true };
  const listeners = new Set<() => void>();
  const crowd = matchmakingCrowd(connectMatchmaking(uuid), {
    statusOf: (id) => statusIn(room, id),
    autoConfirm: () => settings.autoConfirm,
    takeTap: (id) => taps.delete(id),
  });
  return {
    crowd,
    room,
    settings,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setAutoConfirm: (on: boolean) => {
      settings.autoConfirm = on;
      for (const listener of listeners) {
        listener();
      }
    },
    tap: (id: string) => taps.add(id),
  };
});

/**
 * The session's sims, the room as the emcee sees it, and the controls: start, stop, how many sims, whether they
 * tick "Found them" by themselves, and a tap for one. Reading them doesn't own them, so hiding the
 * pane leaves them running.
 */
export function useMatchmakingSims(uuid: string) {
  const sims = sessionSims(uuid);
  const state = useCrowd(sims.crowd);
  const snapshot: RoomSnapshot | undefined = useSyncExternalStore(
    sims.room.subscribe,
    () => sims.room.getSnapshot().view,
  );
  const autoConfirm = useSyncExternalStore(sims.subscribe, () => sims.settings.autoConfirm);
  return {
    ...state,
    snapshot,
    autoConfirm,
    /** "Sim 1", "Sim 2"…, by position, for each of this page's sims. */
    names: new Map(state.ids.map((id, i) => [id, `Sim ${i + 1}`])),
    /** Brings in `count` sims, taking out any running ones first. */
    start: (count: number) => sims.crowd.start(clamp(count)),
    stop: () => sims.crowd.stop(),
    /** Adds or takes out sims to make `count`, leaving the rest where they are. */
    setCount: (count: number) => sims.crowd.resize(clamp(count)),
    setAutoConfirm: sims.setAutoConfirm,
    tap: sims.tap,
    act: sims.room.act,
  };
}
