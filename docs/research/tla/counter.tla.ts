import { counter } from "../../../packages/features/counter/src/feature.ts";
import { applyEvent } from "../../../packages/room/src/feature.ts";

type Pid = "p1" | "p2";

let state = counter.initial;
let present: Pid[] = [];
let sweepDue = false;

const room = () => ({ present: new Set<string>(present) });

/** A participant's first screen connects. */
export const join = (pid: Pid) => {
  if (present.includes(pid)) return;
  present = [...present, pid];
  state = applyEvent(counter, state, { type: "joined", id: pid }, room()).state;
};

/** A participant's last screen closes. */
export const leave = (pid: Pid) => {
  if (!present.includes(pid)) return;
  present = present.filter((p) => p !== pid);
  state = applyEvent(counter, state, { type: "left", id: pid }, room()).state;
};

export const tap = (pid: Pid) => {
  if (!present.includes(pid)) return;
  state = applyEvent(
    counter,
    state,
    { type: "acted", role: "participant", from: pid, action: { type: "increment" } },
    room(),
  ).state;
};

export const reset = () => {
  sweepDue = true;
  state = applyEvent(
    counter,
    state,
    { type: "acted", role: "emcee", from: "emcee", action: { type: "reset" } },
    room(),
  ).state;
};

/** The sweep's pruned, 3 s after a reset. */
export const sweep = () => {
  if (!sweepDue) return;
  sweepDue = false;
  state = applyEvent(counter, state, { type: "pruned" }, room()).state;
};

/** The total the front shows is the sum of the taps it lists. */
export const countIsSumOfTaps = () =>
  state.count === Object.values(state.taps).reduce((a, b) => a + b, 0);

/** @constraint */
export const bounded = () => state.count <= 2;
