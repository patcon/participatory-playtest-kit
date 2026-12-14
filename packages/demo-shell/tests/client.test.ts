import { expect, test } from "vite-plus/test";
import { connectDemoSession } from "../src/client.ts";
import type { DemoSessionOptions, DemoSocketEvent } from "../src/client.ts";
import { deriveLayout } from "../src/machine.ts";
import type { RoleManifest } from "../src/machine.ts";
import { roomServer, until } from "./harness.ts";

const srv = roomServer();
const manifest: RoleManifest = {
  name: "Counter",
  front: {},
  participate: {},
  emcee: { demo: true },
  toolPanes: [{ id: "sim", label: "Simulator" }],
};

function device(
  options: Pick<DemoSessionOptions, "formFactor" | "invitedBy" | "inviteId" | "base">,
) {
  const events: Array<DemoSocketEvent> = [];
  const session = connectDemoSession({
    uuid: "room-1",
    manifest,
    host: srv.url().host,
    protocol: "ws",
    onSocketEvent: (e) => events.push(e),
    ...options,
  });
  const paired = () => {
    const s = session.actor.getSnapshot();
    return (
      s.matches({ desktop: { session: { link: "paired" } } }) ||
      s.matches({ phone: { session: { link: "paired" } } })
    );
  };
  const screen = () => deriveLayout(session.actor.getSnapshot());
  return { session, events, paired, screen };
}
type Device = ReturnType<typeof device>;

const frameRole = (d: Device) => {
  const s = d.screen();
  return s.kind === "stage" ? s.frame?.role : undefined;
};
const phoneRole = (d: Device) => {
  const s = d.screen();
  return s.kind === "phoneRole" ? s.role : undefined;
};

test("a desktop and a phone pair through the room and swap roles", async () => {
  const desk = device({ formFactor: "desktop" });
  await until(() => desk.events.some((e) => e.type === "open"), "desktop open");
  const phone = device({
    formFactor: "phone",
    invitedBy: "desktop",
    inviteId: desk.session.socket.id,
  });
  await until(() => desk.paired() && phone.paired(), "paired");
  expect([frameRole(desk), phoneRole(phone)]).toEqual(["emcee", "participate"]);

  desk.session.actor.send({ type: "frame.swapped" });
  await until(() => phoneRole(phone) === "emcee", "phone takes emcee");
  expect(frameRole(desk)).toBe("participate");

  expect(desk.session.inviteUrl()).toBe(
    `http://${srv.url().host}/room-1/demo?inv=${desk.session.socket.id}&by=desktop`,
  );
  desk.session.dispose();
  await until(() => !phone.paired(), "phone falls back to solo");
  expect(phoneRole(phone)).toBe("emcee");
  phone.session.dispose();
});

test("the invite link opens the demo under the app's base", () => {
  const desk = device({ formFactor: "desktop", base: "/counter" });
  expect(desk.session.inviteUrl()).toBe(
    `http://${srv.url().host}/counter/room-1/demo?inv=${desk.session.socket.id}&by=desktop`,
  );
  desk.session.dispose();
});

test("a dropped socket unpairs, reconnects with the same id and pairs again", async () => {
  const desk = device({ formFactor: "desktop" });
  const phone = device({ formFactor: "phone", invitedBy: "desktop" });
  await until(() => desk.paired() && phone.paired(), "paired");
  const id = phone.session.socket.id;

  await srv.evict("room-1", "close");
  await until(() => phone.events.some((e) => e.type === "close"), "phone close");

  // partysocket waits 1-5 s before its first retry
  await until(() => phone.events.filter((e) => e.type === "open").length === 2, "reopen", 8000);
  await until(() => desk.paired() && phone.paired(), "paired again");
  expect(phone.events.filter((e) => e.type === "open")).toEqual([
    { type: "open", connectionId: id },
    { type: "open", connectionId: id },
  ]);
  desk.session.dispose();
  phone.session.dispose();
}, 15_000);
