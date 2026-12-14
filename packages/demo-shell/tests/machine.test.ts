import { createActor } from "xstate";
import { expect, test, vi } from "vite-plus/test";
import { deriveLayout, demoShellMachine } from "../src/index.ts";
import type { DemoShellInput, FormFactor, RoleManifest } from "../src/index.ts";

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
type Actor = ReturnType<typeof start>;
const layout = (a: Actor) => deriveLayout(a.getSnapshot());
const joined = (formFactor: FormFactor, connectionId: string = formFactor) =>
  ({ type: "peer.joined", formFactor, connectionId }) as const;
const left = (formFactor: FormFactor, connectionId: string = formFactor) =>
  ({ type: "peer.left", formFactor, connectionId }) as const;

/**
 * A desktop and a phone wired through a fake room that, like the real one,
 * stores the assignment, forwards swaps to the other device and replays it on connect.
 */
function pair() {
  let assignment: "normal" | "swapped" = "normal";
  const desk = start({ formFactor: "desktop", manifest: full });
  const phone = start({ formFactor: "phone", manifest: full, invitedBy: "desktop" });
  desk.on("session.swapRequested", (e) => {
    assignment = e.assignment;
    if (phoneUp) {
      phone.send({ type: "session.assigned", assignment });
    }
  });
  let phoneUp = false;
  let conn = 0;
  const phoneConnects = () => {
    conn++;
    phoneUp = true;
    phone.send({ type: "session.assigned", assignment });
    phone.send(joined("desktop"));
    desk.send(joined("phone", `p${conn}`));
  };
  const phoneDrops = () => {
    phoneUp = false;
    phone.send({ type: "self.disconnected" });
    desk.send(left("phone", `p${conn}`));
  };
  const roles = () => {
    const d = layout(desk);
    const p = layout(phone);
    return {
      frame: d.kind === "stage" ? d.frame?.role : d.kind,
      phone: p.kind === "phoneRole" ? p.role : p.kind,
      phonePanes: p.kind === "phoneRole" && p.panes !== null,
    };
  };
  return { desk, phone, phoneConnects, phoneDrops, roles };
}

test("desktop: QR first, then paired stage with emcee frame when a phone joins", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  expect(layout(a).kind).toBe("qrInvite");
  // ignored: not a counterpart
  a.send(joined("desktop", "other-tab"));
  expect(layout(a).kind).toBe("qrInvite");
  a.send(joined("phone"));
  expect(layout(a)).toMatchObject({
    kind: "stage",
    frame: { role: "emcee", demo: true, minimized: false },
    controls: { swap: true, qr: "disabled" },
    panes: { minimized: false, activePaneId: "sim" },
  });
});

test("swap is absolute: the room receives the new assignment, paired or solo", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  const onSwap = vi.fn();
  a.on("session.swapRequested", onSwap);
  a.send({ type: "solo.chosen" });
  a.send({ type: "frame.swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "participate" } });
  a.send(joined("phone"));
  a.send({ type: "frame.swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "emcee" } });
  expect(onSwap.mock.calls).toEqual([
    [expect.objectContaining({ assignment: "swapped" })],
    [expect.objectContaining({ assignment: "normal" })],
  ]);
});

test("phone locked after a swap comes back to the same, complementary roles", () => {
  const s = pair();
  s.phoneConnects();
  s.desk.send({ type: "frame.swapped" });
  expect(s.roles()).toMatchObject({ frame: "participate", phone: "emcee" });
  s.phoneDrops();
  s.phoneConnects();
  expect(s.roles()).toMatchObject({ frame: "participate", phone: "emcee" });
});

test("swapping while the phone is away reaches the phone when it returns", () => {
  const s = pair();
  s.phoneConnects();
  s.phoneDrops();
  s.desk.send({ type: "frame.swapped" });
  s.phoneConnects();
  expect(s.roles()).toMatchObject({ frame: "participate", phone: "emcee" });
});

test("phone that loses its connection falls back to the phone-only session, then re-pairs", () => {
  const s = pair();
  s.phoneConnects();
  s.phoneDrops();
  expect(s.roles()).toMatchObject({ phone: "emcee", phonePanes: true });
  s.phoneConnects();
  expect(s.roles()).toMatchObject({ phone: "participate", phonePanes: false });
});

test("a late close from a replaced connection does not unpair", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  a.send(joined("phone", "old"));
  a.send(joined("phone", "new"));
  a.send(left("phone", "old"));
  expect(layout(a)).toMatchObject({ controls: { qr: "disabled" } });
  a.send(left("phone", "new"));
  expect(layout(a)).toMatchObject({ controls: { qr: "closed" } });
});

test("a second desktop's swap reaches every device through the room", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  a.send(joined("phone"));
  a.send({ type: "session.assigned", assignment: "swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "participate" } });
});

test("single phone role: no swap; phone takes the role when paired, frame otherwise", () => {
  const m: RoleManifest = { name: "X", participate: {}, toolPanes: [] };
  const a = start({ formFactor: "desktop", manifest: m });
  const onSwap = vi.fn();
  a.on("session.swapRequested", onSwap);
  a.send({ type: "solo.chosen" });
  expect(layout(a)).toMatchObject({
    front: { custom: false, name: "X" },
    frame: { role: "participate" },
    controls: { swap: false },
    panes: null,
  });
  a.send({ type: "frame.swapped" });
  expect(layout(a)).toMatchObject({ frame: { role: "participate" } });
  expect(onSwap).not.toHaveBeenCalled();
  a.send(joined("phone"));
  expect(layout(a)).toMatchObject({ frame: null });
});

test("desktop solo: QR opens; a phone joining closes it and disables it; leaving re-enables", () => {
  const a = start({ formFactor: "desktop", manifest: full });
  a.send({ type: "solo.chosen" });
  a.send({ type: "qr.opened" });
  expect(layout(a)).toMatchObject({ controls: { qr: "open" } });
  a.send(joined("phone"));
  expect(layout(a)).toMatchObject({ controls: { qr: "disabled" } });
  a.send(left("phone"));
  expect(layout(a)).toMatchObject({ kind: "stage", controls: { qr: "closed" } });
});

test("phone: share screen, solo is emcee with panes, paired follows the room's assignment", () => {
  const a = start({ formFactor: "phone", manifest: full });
  expect(layout(a).kind).toBe("shareInvite");
  a.send({ type: "solo.chosen" });
  expect(layout(a)).toMatchObject({
    kind: "phoneRole",
    role: "emcee",
    panes: { activePaneId: "sim" },
  });
  a.send(joined("desktop"));
  expect(layout(a)).toMatchObject({ kind: "phoneRole", role: "participate", panes: null });
  a.send({ type: "session.assigned", assignment: "swapped" });
  expect(layout(a)).toMatchObject({ role: "emcee" });
  a.send(left("desktop"));
  expect(layout(a)).toMatchObject({ role: "emcee", panes: { activePaneId: "sim" } });
});

test("invited devices show connecting, then pair or time out to the start screen", () => {
  vi.useFakeTimers();
  const p = start({ formFactor: "phone", manifest: full, invitedBy: "desktop" });
  expect(layout(p).kind).toBe("connecting");
  p.send(joined("desktop"));
  expect(layout(p)).toMatchObject({ role: "participate" });

  const d = start({ formFactor: "desktop", manifest: full, invitedBy: "phone" });
  vi.advanceTimersByTime(9999);
  expect(layout(d).kind).toBe("connecting");
  vi.advanceTimersByTime(1);
  expect(layout(d).kind).toBe("qrInvite");
  d.send(joined("phone"));
  expect(layout(d).kind).toBe("stage");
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

test("theme is absolute: shown at once, sent to the room, and the room's value wins", () => {
  const a = start({ formFactor: "phone", manifest: full });
  const onTheme = vi.fn();
  a.on("session.themeRequested", onTheme);
  expect(a.getSnapshot().context.theme).toBe("light");
  a.send({ type: "theme.chosen", theme: "dark" });
  expect(a.getSnapshot().context.theme).toBe("dark");
  expect(onTheme).toHaveBeenCalledWith(expect.objectContaining({ theme: "dark" }));
  // another device chose light after
  a.send({ type: "session.themed", theme: "light" });
  expect(a.getSnapshot().context.theme).toBe("light");
});

test("starts in the theme this browser last saw, until the room says otherwise", () => {
  const a = start({ formFactor: "desktop", manifest: full, theme: "dark" });
  expect(a.getSnapshot().context.theme).toBe("dark");
  a.send({ type: "session.themed", theme: "light" });
  expect(a.getSnapshot().context.theme).toBe("light");
});
