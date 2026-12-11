import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { z } from "zod";
import { connectDemoSession } from "../src/client.ts";
import type { DemoSession } from "../src/client.ts";
import { deriveLayout } from "../src/machine.ts";
import type { FormFactor, RoleManifest } from "../src/machine.ts";
import { Assignment } from "../src/protocol.ts";
import { roomServer, sleep, until } from "./harness.ts";

/**
 * Replays the server side of rooms recorded with real Android phones
 * (tests/fixtures/real-*.json, from prototypes/demo-shell-proto) through the
 * real room, one real client per recorded connection, and checks the two
 * screens never show the same role while both think they're paired.
 */
const srv = roomServer();
const ROOM = "replay";
const manifest: RoleManifest = {
  name: "Counter",
  front: {},
  participate: {},
  emcee: { demo: true },
  toolPanes: [{ id: "sim", label: "Simulator" }],
};

const RecordedPeer = z.object({
  id: z.string(),
  ff: z.enum(["desktop", "phone"]),
  inv: z.string(),
});
const ServerEntry = z.discriminatedUnion("kind", [
  z.object({
    src: z.literal("server"),
    kind: z.literal("connect"),
    t: z.number(),
    peer: RecordedPeer,
  }),
  z.object({
    src: z.literal("server"),
    kind: z.literal("close"),
    t: z.number(),
    peer: RecordedPeer,
    code: z.number(),
  }),
  /** The old prototype protocol (`p.swap` toggles) recorded no assignment. */
  z.object({
    src: z.literal("server"),
    kind: z.literal("swap"),
    t: z.number(),
    from: z.string(),
    assignment: Assignment.optional(),
  }),
]);
type Step = z.infer<typeof ServerEntry>;

const fixturesDir = join(import.meta.dirname, "fixtures");
const fixtures = readdirSync(fixturesDir).filter((f) => /^real-.*\.json$/.test(f));

function timeline(file: string): Array<Step> {
  const { log } = z
    .object({ log: z.array(z.unknown()) })
    .parse(JSON.parse(readFileSync(join(fixturesDir, file), "utf8")));
  return log
    .flatMap((entry) => {
      const step = ServerEntry.safeParse(entry);
      return step.success ? [step.data] : [];
    })
    .sort((a, b) => a.t - b.t);
}

interface Client {
  id: string;
  formFactor: FormFactor;
  session: DemoSession;
}

const isPaired = (c: Client) =>
  c.session.actor.getSnapshot().matches({ [c.formFactor]: { session: { link: "paired" } } });

/** The role each screen shows: the desktop's frame, or the phone itself. */
function role(c: Client) {
  const screen = deriveLayout(c.session.actor.getSnapshot());
  if (screen.kind === "stage") {
    return screen.frame?.role;
  }
  return screen.kind === "phoneRole" ? screen.role : undefined;
}

/** Codes a browser or Node client may send in close(); others need a plain close. */
const sendable = (code: number) => code === 1000 || (code >= 3000 && code <= 4999);

test.each(fixtures)(
  "%s: paired screens never show the same role",
  async (file) => {
    const steps = timeline(file);
    const live: Array<Client> = [];
    const violations: Array<string> = [];
    let pairedChecks = 0;

    const check = (at: string) => {
      for (const d of live.filter((c) => c.formFactor === "desktop" && isPaired(c))) {
        for (const p of live.filter((c) => c.formFactor === "phone" && isPaired(c))) {
          pairedChecks++;
          if (role(d) === role(p)) {
            violations.push(`${at}: desktop ${d.id} frame and phone ${p.id} both ${role(d)}`);
          }
        }
      }
      // and each screen's link matches who is really connected
      for (const c of live) {
        const counterpartLive = live.some((o) => o.formFactor !== c.formFactor);
        const inSession = c.session.actor.getSnapshot().matches({ [c.formFactor]: "session" });
        if (inSession && isPaired(c) !== counterpartLive) {
          violations.push(
            `${at}: ${c.formFactor} ${c.id} paired=${isPaired(c)}, counterpart live=${counterpartLive}`,
          );
        }
      }
    };

    for (const [i, step] of steps.entries()) {
      const at = `#${i} ${step.kind}`;
      if (step.kind === "connect") {
        const { id, ff, inv } = step.peer;
        let opened = false;
        const session = connectDemoSession({
          uuid: ROOM,
          formFactor: ff,
          manifest,
          invitedBy: inv ? (ff === "phone" ? "desktop" : "phone") : undefined,
          inviteId: inv || undefined,
          connectionId: id,
          host: srv.url().host,
          protocol: "ws",
          onSocketEvent: (e) => {
            opened ||= e.type === "open";
          },
        });
        live.push({ id, formFactor: ff, session });
        await until(() => opened, `${at} open`);
      } else if (step.kind === "close") {
        // The oldest live socket with this id: a late close of a replaced socket.
        const index = live.findIndex((c) => c.id === step.peer.id);
        const [client] = live.splice(index, 1);
        if (!client) {
          throw new Error(`${at}: no live client ${step.peer.id}`);
        }
        let closed = false;
        client.session.socket.addEventListener("close", () => {
          closed = true;
        });
        client.session.socket.close(sendable(step.code) ? step.code : undefined);
        await until(() => closed, `${at} close`);
        client.session.actor.stop();
      } else {
        // Old toggle protocol: the recorded swap is the desktop's swap button.
        const desk = live.findLast((c) => c.id === step.from);
        desk?.session.actor.send({ type: "frame.swapped" });
      }
      await sleep(60);
      check(at);
    }

    for (const c of live) {
      c.session.dispose();
    }
    expect(violations).toEqual([]);
    expect(pairedChecks).toBeGreaterThan(0);
  },
  30_000,
);
