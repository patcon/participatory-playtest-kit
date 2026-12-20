import { arrivals } from "../../../packages/features/arrivals/src/feature.ts";
import { applyEvent } from "../../../packages/room/src/feature.ts";

type Pid = "p1" | "p2";
let state = arrivals.initial;
let present: Pid[] = [];
let sweepDue = false;
let last: "other" | "reset" | "toArriving" = "other";

const room = () => ({ present: new Set<string>(present) });
const fold = (event: any) => {
  state = applyEvent(arrivals, state, event, room()).state;
};

export const join = (pid: Pid) => {
  if (present.includes(pid)) return;
  present = [...present, pid];
  last = "other";
  fold({ type: "joined", id: pid });
};
export const leave = (pid: Pid) => {
  if (!present.includes(pid)) return;
  present = present.filter((p) => p !== pid);
  last = "other";
  fold({ type: "left", id: pid });
};
export const ready = (pid: Pid) => {
  if (!present.includes(pid)) return;
  last = "other";
  fold({ type: "acted", role: "participant", from: pid, action: { type: "ready" } });
};
export const setThreshold = (threshold: 1 | 2) => {
  last = "other";
  fold({ type: "acted", role: "emcee", from: "e", action: { type: "threshold", threshold } });
};
export const setSource = (source: "connected" | "ready") => {
  last = "other";
  fold({ type: "acted", role: "emcee", from: "e", action: { type: "source", source } });
};
export const toArriving = () => {
  if (state.phase !== "activity") return;
  last = "toArriving";
  fold({ type: "acted", role: "emcee", from: "e", action: { type: "phase", phase: "arriving" } });
};
export const reset = () => {
  sweepDue = true;
  last = "reset";
  fold({ type: "acted", role: "emcee", from: "e", action: { type: "reset" } });
};
export const sweep = () => {
  if (!sweepDue) return;
  sweepDue = false;
  last = "other";
  fold({ type: "pruned" });
};

/** The emcee's reset, or their switch back to arriving, leaves the room arriving. */
export const emceeCanGoBackToArriving = () => last === "other" || state.phase === "arriving";

/** @constraint */
export const bounded = () => state.finales <= 2;
