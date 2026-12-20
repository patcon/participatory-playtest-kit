// The stream bookkeeping of packages/room/src/server.ts (onMessage, #restream, #queue, #newest)
// and the front's applyStream in client.ts, on one channel. Sockets a and b are p1's, c is p2's.
type Slot = "a" | "b" | "c";
type Pid = "p1" | "p2";
type V = 0 | 1;
const pidOf = { a: "p1", b: "p1", c: "p2" } as const;
const slots = ["a", "b", "c"] as const;
const pids = ["p1", "p2"] as const;

interface Sock {
  open: boolean;
  sample: { value: V; at: number } | null;
}
const closed: Sock = { open: false, sample: null };

let socks: { a: Sock; b: Sock; c: Sock } = { a: closed, b: closed, c: closed };
let clock = 0;
/** #pending: samples by pid, and who left, since the last batch went out. */
let pending: { samples: { p1: V | null; p2: V | null }; left: { p1: boolean; p2: boolean } } = {
  samples: { p1: null, p2: null },
  left: { p1: false, p2: false },
};
let batchDue = false;
/** What the front shows for each pid. */
let front: { p1: V | null; p2: V | null } = { p1: null, p2: null };

/** #newest(pid): the sample with the largest `at` across pid's open sockets, the later socket on a tie. */
const newest = (pid: Pid): V | null => {
  let best: { value: V; at: number } | null = null;
  for (const s of slots) {
    const sample = socks[s].sample;
    if (
      socks[s].open &&
      pidOf[s] === pid &&
      sample !== null &&
      (best === null || best.at <= sample.at)
    ) {
      best = sample;
    }
  }
  return best === null ? null : best.value;
};

export const connect = (s: Slot) => {
  if (socks[s].open) return;
  socks = { ...socks, [s]: { open: true, sample: null } };
};

/** onMessage with a sample. `tick` false: Date.now() hasn't moved since the last sample. */
export const send = (s: Slot, value: V, tick: boolean) => {
  if (!socks[s].open || clock >= 3) return;
  if (tick) clock += 1;
  socks = { ...socks, [s]: { open: true, sample: { value, at: clock } } };
  pending = { ...pending, samples: { ...pending.samples, [pidOf[s]]: value } };
  batchDue = true;
};

/** onClose, then #restream(pid). */
export const close = (s: Slot) => {
  if (!socks[s].open) return;
  socks = { ...socks, [s]: closed };
  const pid = pidOf[s];
  const remaining = newest(pid);
  pending = {
    samples: { ...pending.samples, [pid]: remaining },
    left: { ...pending.left, [pid]: true },
  };
  batchDue = true;
};

/** The batch timer fires: the front applies the frame, left first, then samples. */
export const flush = () => {
  if (!batchDue) return;
  let next = { ...front };
  for (const pid of pids) if (pending.left[pid]) next = { ...next, [pid]: null };
  for (const pid of pids)
    if (pending.samples[pid] !== null) next = { ...next, [pid]: pending.samples[pid] };
  front = next;
  pending = { samples: { p1: null, p2: null }, left: { p1: false, p2: false } };
  batchDue = false;
};

/** Once a batch has gone out, the front shows each pid's newest sample across its open screens. */
export const frontShowsNewest = () =>
  batchDue || (front.p1 === newest("p1") && front.p2 === newest("p2"));
