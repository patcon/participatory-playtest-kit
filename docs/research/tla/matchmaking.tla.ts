import { matchmaking } from "../../../packages/features/matchmaking/src/feature.ts";
import { applyEvent } from "../../../packages/room/src/feature.ts";

type Pid = "p1" | "p2" | "p3" | "p4";
let state = matchmaking.initial;
let here = { p1: false, p2: false, p3: false, p4: false };
const pids = ["p1", "p2", "p3", "p4"] as const;
const presentIds = () => pids.filter((p) => here[p]);
let sweepDue = false;

const room = () => ({ present: new Set<string>(presentIds()) });
const fold = (event: any) => {
  state = applyEvent(matchmaking, state, event, room()).state;
};
const emcee = (action: any) => fold({ type: "acted", role: "emcee", from: "e", action });

export const join = (pid: Pid) => {
  if (here[pid]) return;
  here = { ...here, [pid]: true };
  fold({ type: "joined", id: pid });
};
export const leave = (pid: Pid) => {
  if (!here[pid]) return;
  here = { ...here, [pid]: false };
  fold({ type: "left", id: pid });
};
export const ready = (pid: Pid) => {
  if (!here[pid]) return;
  fold({ type: "acted", role: "participant", from: pid, action: { type: "ready" } });
};
export const found = (pid: Pid, f: boolean) => {
  if (!here[pid]) return;
  fold({ type: "acted", role: "participant", from: pid, action: { type: "found", found: f } });
};
export const start = (seed: 0 | 1) => emcee({ type: "start", seed });
export const moveOn = () => emcee({ type: "moveOn" });
export const back = () => emcee({ type: "back" });
export const reset = () => {
  sweepDue = true;
  emcee({ type: "reset" });
};
export const sweep = () => {
  if (!sweepDue) return;
  sweepDue = false;
  fold({ type: "pruned" });
};

/** In the lobby there are no groups, cues, round config or found flags. */
export const lobbyIsClean = () =>
  state.phase !== "lobby" ||
  (state.groups.length === 0 &&
    state.roundConfig === null &&
    state.participants.every((p) => p.group === null && !p.found));

/** Every member's group is one of the round's groups, and only grouped members have found theirs. */
export const groupsInRange = () =>
  state.participants.every((p) =>
    p.group === null ? !p.found : p.group >= 0 && p.group < state.groups.length,
  );

/** Every phone that's here is a member, once. */
export const presentAreMembersOnce = () =>
  presentIds().every((id) => state.participants.filter((p) => p.id === id).length === 1) &&
  new Set(state.participants.map((p) => p.id)).size === state.participants.length;

/** The round number never goes below 0, and outside the lobby a round has started. */
export const roundCount = () => state.round >= 0 && (state.phase === "lobby" || state.round >= 1);

/** @constraint */
export const bounded = () => state.round <= 1;
