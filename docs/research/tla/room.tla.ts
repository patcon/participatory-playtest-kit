// The presence protocol of packages/room/src/server.ts, handler by handler.
// Sockets a and b belong to p1 (a reload or a second tab), c to p2.
type Slot = "a" | "b" | "c";
type Pid = "p1" | "p2";
const pidOf = { a: "p1", b: "p1", c: "p2" } as const;

interface Sock {
  /** idle: never connected or fully closed. open: readyState OPEN. closing: the room called close(). */
  status: "idle" | "open" | "closing";
  /** The client end: alive answers pings, dead went away without the runtime seeing a close. */
  alive: boolean;
  pinged: boolean;
  dropped: boolean;
}
const fresh: Sock = { status: "idle", alive: true, pinged: false, dropped: false };

let socks: { a: Sock; b: Sock; c: Sock } = { a: fresh, b: fresh, c: fresh };
/** Who the feature holds as here: joined minus left, cut to `present` by each pruned. */
let here = { p1: false, p2: false };
/** Scheduled sweeps in firing order (same delay), each with the live sockets its ping still waits on. */
let sweeps: Array<{ a: boolean; b: boolean; c: boolean }> = [];
let pings = 0;

const live = (s: Slot) => socks[s].status === "open";
const screensOf = (pid: Pid) =>
  (live("a") && pidOf.a === pid ? 1 : 0) +
  (live("b") && pidOf.b === pid ? 1 : 0) +
  (live("c") && pidOf.c === pid ? 1 : 0);
const pruned = () => {
  here = { p1: screensOf("p1") > 0, p2: screensOf("p2") > 0 };
};
const set = (s: Slot, sock: Sock) => {
  socks = { ...socks, [s]: sock };
};

/** onConnect: a participant joins when this is its only live screen. */
export const connect = (s: Slot) => {
  if (socks[s].status !== "idle") return;
  set(s, fresh);
  set(s, { ...fresh, status: "open" });
  if (screensOf(pidOf[s]) === 1) here = { ...here, [pidOf[s]]: true };
};

/** The client closes its socket and the runtime delivers onClose. */
export const clientClose = (s: Slot) => {
  if (socks[s].status !== "open" || !socks[s].alive) return;
  set(s, { ...socks[s], status: "idle" });
  if (screensOf(pidOf[s]) === 0) here = { ...here, [pidOf[s]]: false };
};

/** The phone sleeps or loses signal: the runtime still sees the socket open. */
export const vanish = (s: Slot) => {
  if (socks[s].status !== "open" || !socks[s].alive) return;
  set(s, { ...socks[s], alive: false });
};

/** onClose for a socket the room closed itself, or a dead one the runtime finally notices. */
export const runtimeClose = (s: Slot) => {
  const sock = socks[s];
  if (sock.status === "idle" || (sock.status === "open" && sock.alive)) return;
  set(s, { ...sock, status: "idle", alive: true });
  if (!sock.dropped && screensOf(pidOf[s]) === 0) here = { ...here, [pidOf[s]]: false };
};

/** A live client answers a ping: onMessage(PONG). It clears its wait in every sweep. */
export const pong = (s: Slot) => {
  const sock = socks[s];
  if (sock.status !== "open" || !sock.alive || !sock.pinged) return;
  set(s, { ...sock, pinged: false });
  sweeps = sweeps.map((w) => ({ ...w, [s]: false }));
};

/** The emcee resets: reduce asks to prune, so pruned now, then #ping, which schedules a sweep. */
export const prune = () => {
  if (pings >= 2) return;
  pings += 1;
  pruned();
  const waits = { a: false, b: false, c: false };
  for (const s of ["a", "b", "c"] as const) {
    if (live(s)) {
      set(s, { ...socks[s], pinged: true });
      waits[s] = socks[s].alive;
    }
  }
  sweeps = [...sweeps, waits];
};

/**
 * The oldest sweep fires. Timing: it can't fire before every live client its own ping reached
 * has had its 3 s to answer, so it waits until each has answered that ping.
 */
export const sweep = () => {
  if (sweeps.length === 0) return;
  const [w] = sweeps;
  if (w.a || w.b || w.c) return;
  sweeps = sweeps.slice(1);
  const gone = { p1: false, p2: false };
  for (const s of ["a", "b", "c"] as const) {
    if (live(s) && socks[s].pinged) {
      set(s, { ...socks[s], dropped: true, status: "closing" });
      gone[pidOf[s]] = true;
    }
  }
  for (const pid of ["p1", "p2"] as const) {
    if (gone[pid] && screensOf(pid) === 0) here = { ...here, [pid]: false };
  }
  pruned();
};

/** The room never drops a socket whose phone is still there and answering. */
export const neverDropsAnAnsweringPhone = () =>
  !(socks.a.dropped && socks.a.alive && socks.a.status === "closing") &&
  !(socks.b.dropped && socks.b.alive && socks.b.status === "closing") &&
  !(socks.c.dropped && socks.c.alive && socks.c.status === "closing");

/** A participant the feature holds as here has a live screen, and one with a live screen is here. */
export const hereMatchesScreens = () =>
  here.p1 === screensOf("p1") > 0 && here.p2 === screensOf("p2") > 0;
