import type { PhoneView, RoomSnapshot } from "../feature.ts";

/**
 * What an observer's phone shows, from the room as the front sees it: waiting in the lobby, and the
 * first group's screen once there are groups. An observer is in no group, so it shows one.
 */
export function observerView(snapshot: RoomSnapshot): PhoneView {
  const [first] = snapshot.groups;
  const shown = snapshot.phase === "lobby" || first === undefined;
  return {
    me: shown
      ? { status: "waiting" }
      : {
          status: snapshot.phase === "activity" ? "activity" : "matched",
          cue: first.cue,
          group: { size: first.size, found: first.found },
        },
    nextCue: snapshot.config.cue,
    showFoundCount: snapshot.config.showFoundCount,
  };
}
