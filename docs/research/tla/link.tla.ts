// The desktop's pairing in packages/demo-shell/src/machine.ts, restated: the entry states,
// linkRegion's solo/paired with its guards and assigns, and the qr region. Peers x and y are
// phones (counterparts), z is another desktop.
type Peer = "x" | "y" | "z";
const formOf = { x: "phone", y: "phone", z: "desktop" } as const;
const self = "desktop";

let top: "joining" | "awaitingPhone" | "session" = "joining";
let link: "solo" | "paired" = "solo";
let qr: "closed" | "open" = "closed";
let counterparts: Peer[] = [];
// The room: open sockets per peer id (a replaced socket can close after its successor opened).
let sockets = { x: 0, y: 0, z: 0 };
let up = true;
const online = (id: Peer) => sockets[id] > 0;

const isCounterpart = (id: Peer) => formOf[id] !== self;
const add = (id: Peer) => {
  if (!counterparts.includes(id)) counterparts = [...counterparts, id];
};

const joined = (id: Peer) => {
  if (!isCounterpart(id)) return;
  if (top !== "session") {
    top = "session";
    link = "paired";
    qr = "closed";
    add(id);
    return;
  }
  if (qr === "open") qr = "closed";
  link = "paired";
  add(id);
};

const left = (id: Peer) => {
  if (top !== "session") return;
  const last = isCounterpart(id) && counterparts.every((c) => c === id);
  counterparts = counterparts.filter((c) => c !== id);
  if (link === "paired" && last) link = "solo";
};

const selfDisconnected = () => {
  if (top !== "session" || link !== "paired") return;
  link = "solo";
  counterparts = [];
};

/** A peer opens a socket: the room tells the desktop demo.joined. */
export const peerOpens = (id: Peer) => {
  if (sockets[id] >= 2) return;
  sockets = { ...sockets, [id]: sockets[id] + 1 };
  if (up) joined(id);
};

/** One of a peer's sockets closes: demo.left only when it was its last. */
export const peerCloses = (id: Peer) => {
  if (sockets[id] === 0) return;
  sockets = { ...sockets, [id]: sockets[id] - 1 };
  if (up && !online(id)) left(id);
};

/** The desktop's own socket closes. */
export const desktopDrops = () => {
  if (!up) return;
  up = false;
  selfDisconnected();
};

/** It reconnects and gets the roster: peer.joined for everyone online. */
export const desktopReconnects = () => {
  if (up) return;
  up = true;
  for (const id of ["x", "y", "z"] as const) if (online(id)) joined(id);
};

export const joinTimeout = () => {
  if (top === "joining") top = "awaitingPhone";
};
export const soloChosen = () => {
  if (top !== "awaitingPhone") return;
  top = "session";
  link = "solo";
  qr = "closed";
};
export const qrOpened = () => {
  if (top === "session" && link === "solo") qr = "open";
};
export const qrClosed = () => {
  if (top === "session") qr = "closed";
};

/** Paired exactly when there's a counterpart. */
export const pairedIffCounterpart = () => (link === "paired") === counterparts.length > 0;

/** The QR invite is open only while solo. */
export const qrOnlyWhenSolo = () => qr === "closed" || link === "solo";

/** While the desktop is connected and in session, its counterparts are exactly the phones online. */
export const counterpartsAreConnectedPhones = () =>
  !up ||
  (["x", "y"] as const).every((p) => counterparts.includes(p) === (top === "session" && online(p)));
