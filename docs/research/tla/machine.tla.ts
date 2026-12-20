import {
  initialTransition,
  transition,
} from "../../../packages/demo-shell/node_modules/xstate/dist/xstate.esm.js";
import { demoShellMachine, deriveLayout } from "../../../packages/demo-shell/src/machine.ts";

const manifest = {
  name: "x",
  participate: {},
  emcee: {},
  toolPanes: [{ id: "sim", label: "Sim" }],
};
const [first] = initialTransition(demoShellMachine, {
  formFactor: "desktop",
  manifest,
  invitedBy: "phone",
});

const base = first.context;
// Only the parts that change, as plain data: the state value as JSON, and the counterparts.
let value: string = JSON.stringify(first.value);
let counterparts: Array<"x" | "y" | "z"> = [];

const snap = () =>
  demoShellMachine.resolveState({ value: JSON.parse(value), context: { ...base, counterparts } });
const step = (event: any) => {
  const [next] = transition(demoShellMachine, snap(), event);
  value = JSON.stringify(next.value);
  counterparts = next.context.counterparts as Array<"x" | "y" | "z">;
};

type Peer = "x" | "y" | "z";
const formOf = { x: "phone", y: "phone", z: "desktop" } as const;
let connected = { x: false, y: false, z: false };

export const peerJoined = (connectionId: Peer) => {
  if (connected[connectionId]) return;
  connected = { ...connected, [connectionId]: true };
  step({ type: "peer.joined", formFactor: formOf[connectionId], connectionId });
};
export const peerLeft = (connectionId: Peer) => {
  if (!connected[connectionId]) return;
  connected = { ...connected, [connectionId]: false };
  step({ type: "peer.left", formFactor: formOf[connectionId], connectionId });
};
export const selfDisconnected = () => step({ type: "self.disconnected" });
export const soloChosen = () => step({ type: "solo.chosen" });
export const qrOpened = () => step({ type: "qr.opened" });
export const qrClosed = () => step({ type: "qr.closed" });
export const joinTimeout = () => step({ type: "xstate.after.joinTimeout.demo.desktop.joining" });

const inSession = () => snap().matches({ desktop: "session" });
const paired = () => snap().matches({ desktop: { session: { link: "paired" } } });

/** Paired exactly when there's a counterpart, and none is held outside a paired link. */
export const pairedIffCounterpart = () => paired() === counterparts.length > 0;

/** The QR invite is open only while solo. */
export const qrOnlyWhenSolo = () =>
  !snap().matches({ desktop: { session: { qr: "open" } } }) || !paired();

/** The layout derives in every state. */
export const layoutDerives = () => deriveLayout(snap()).kind;

/** @view */
export const abstract = () => ({ value, counterparts, connected });
