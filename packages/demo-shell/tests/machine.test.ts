import { createActor } from "xstate";
import { expect, test, vi } from "vite-plus/test";
import { deriveLayout, demoShellMachine } from "../src/index.ts";
import type { DemoShellInput, RoleManifest } from "../src/index.ts";

const full: RoleManifest = {
  name: "Counter",
  front: {},
  participate: {},
  emcee: { demo: true },
  toolPanes: [{ id: "sim", label: "Simulator" }],
};

function start(input: DemoShellInput) {
  return createActor(demoShellMachine, { input }).start();
}
const layout = (a: ReturnType<typeof start>) => deriveLayout(a.getSnapshot());

test("desktop: QR first, then paired stage with emcee frame when a phone joins", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  expect(layout(a).kind).toBe("qrInvite");
  a.send({ type: "peer.joined", formFactor: "desktop" }); // ignored: not a counterpart
  expect(layout(a).kind).toBe("qrInvite");
  a.send({ type: "peer.joined", formFactor: "phone" });
  const l = layout(a);
  expect(l).toMatchObject({
    kind: "stage",
    frame: { role: "emcee", demo: true, minimized: false },
    controls: { swap: true, qr: "disabled" },
    panes: { minimized: false, activePaneId: "sim" },
  });
});

test("desktop paired: swap flips frame and asks the phone to flip", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  const onSwap = vi.fn();
  a.on("session.swapRequested", onSwap);
  a.send({ type: "peer.joined", formFactor: "phone" });
  a.send({ type: "frame.swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "participate" } });
  expect(onSwap).toHaveBeenCalledTimes(1);
});

test("desktop solo: swap cycles locally; phone joining resets to normal; leaving drops to solo", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  const onSwap = vi.fn();
  a.on("session.swapRequested", onSwap);
  a.send({ type: "solo.chosen" });
  expect(layout(a)).toMatchObject({
    kind: "stage",
    frame: { role: "emcee" },
    controls: { qr: "closed" },
  });
  a.send({ type: "frame.swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "participate" } });
  expect(onSwap).not.toHaveBeenCalled();

  a.send({ type: "qr.opened" });
  expect(layout(a)).toMatchObject({ controls: { qr: "open" } });
  a.send({ type: "peer.joined", formFactor: "phone" });
  expect(layout(a)).toMatchObject({ frame: { role: "emcee" }, controls: { qr: "disabled" } });

  a.send({ type: "peer.left", formFactor: "phone" });
  expect(layout(a)).toMatchObject({ kind: "stage", controls: { qr: "closed" } });
});

test("single phone role: no swap; phone takes the role when paired, frame otherwise", () => {
  const m: RoleManifest = { name: "X", participate: {}, toolPanes: [] };
  const a = start({ formFactor: "desktop", manifest: m });
  a.send({ type: "solo.chosen" });
  expect(layout(a)).toMatchObject({
    front: { custom: false, name: "X" },
    frame: { role: "participate" },
    controls: { swap: false },
    panes: null,
  });
  a.send({ type: "frame.swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "participate" } });
  a.send({ type: "peer.joined", formFactor: "phone" });
  expect(layout(a)).toMatchObject({ frame: null });
});

test("phone: share screen, solo is emcee with panes, paired starts as participate and follows swaps", () => {
  const a = start({ formFactor: "phone", manifest: full });
  expect(layout(a).kind).toBe("shareInvite");
  a.send({ type: "solo.chosen" });
  expect(layout(a)).toMatchObject({
    kind: "phoneRole",
    role: "emcee",
    panes: { activePaneId: "sim" },
  });
  a.send({ type: "peer.joined", formFactor: "desktop" });
  expect(layout(a)).toMatchObject({ kind: "phoneRole", role: "participate", panes: null });
  a.send({ type: "peer.swapped" });
  expect(layout(a)).toMatchObject({ role: "emcee" });
});

test("invited devices show connecting, then pair or time out to the start screen", () => {
  vi.useFakeTimers();
  const p = start({ formFactor: "phone", manifest: full, invitedBy: "desktop" });
  expect(layout(p).kind).toBe("connecting");
  p.send({ type: "peer.joined", formFactor: "desktop" });
  expect(layout(p)).toMatchObject({ role: "participate" });

  const d = start({ formFactor: "desktop", manifest: full, invitedBy: "phone" });
  expect(layout(d).kind).toBe("connecting");
  vi.advanceTimersByTime(5000);
  expect(layout(d).kind).toBe("qrInvite");
  vi.useRealTimers();
});

test("panes: tab selection and minimize", () => {
  const a = start({
    formFactor: "desktop",
    manifest: { ...full, toolPanes: [...full.toolPanes, { id: "log", label: "Log" }] },
  });
  a.send({ type: "solo.chosen" });
  a.send({ type: "panes.tabSelected", paneId: "log" });
  a.send({ type: "panes.minimized" });
  expect(layout(a)).toMatchObject({ panes: { activePaneId: "log", minimized: true } });
});
