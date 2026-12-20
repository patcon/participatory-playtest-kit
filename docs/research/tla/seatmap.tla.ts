import { seatMap } from "../../../packages/features/seat-map/src/feature.ts";
import { applyEvent } from "../../../packages/room/src/feature.ts";

type Pid = "p1" | "p2";
let state = seatMap.initial;
let present: Pid[] = [];
let sweepDue = false;

const room = () => ({ present: new Set<string>(present) });
const fold = (event: any) => {
  state = applyEvent(seatMap, state, event, room()).state;
};

export const join = (pid: Pid) => {
  if (present.includes(pid)) return;
  present = [...present, pid];
  fold({ type: "joined", id: pid });
};
export const leave = (pid: Pid) => {
  if (!present.includes(pid)) return;
  present = present.filter((p) => p !== pid);
  fold({ type: "left", id: pid });
};
/** A phone enters someone's code, as it shows on their screen. */
export const enterCodeOf = (pid: Pid, owner: Pid) => {
  if (!present.includes(pid)) return;
  const code = state.codes[owner];
  if (code === undefined) return;
  fold({ type: "acted", role: "participant", from: pid, action: { type: "enter", code } });
};
export const reset = () => {
  sweepDue = true;
  fold({ type: "acted", role: "emcee", from: "e", action: { type: "reset" } });
};
export const sweep = () => {
  if (!sweepDue) return;
  sweepDue = false;
  fold({ type: "pruned" });
};

/** Every present phone has a code, and no two phones share one. */
export const codesUniqueAndPresentHaveOne = () =>
  present.every((p) => state.codes[p] !== undefined) &&
  new Set(Object.values(state.codes)).size === Object.keys(state.codes).length;

/** Every link joins two phones the map still shows. */
export const linksHaveNodes = () =>
  state.links.every(([a, b]) => state.codes[a] !== undefined && state.codes[b] !== undefined);

/** A phone whose last entry says "linked" or "already" still has that link. */
export const lastEntryMatchesLinks = () =>
  Object.entries(state.entries).every(([id, e]) => {
    if (e.outcome !== "linked" && e.outcome !== "already") return true;
    const owner = Object.keys(state.codes).find((o) => state.codes[o] === e.code);
    return (
      owner !== undefined &&
      state.links.some(([a, b]) => (a === id && b === owner) || (b === id && a === owner))
    );
  });

/** @constraint */
export const bounded = () =>
  state.issued <= 3 && Object.values(state.entries).every((e) => e.n <= 2);
