import { createActor } from "xstate";
import { expect, test } from "vite-plus/test";
import { deriveLayout, demoShellMachine } from "../src/machine.ts";
import type { Assignment, RoleManifest } from "../src/machine.ts";

/**
 * Two-device simulation, moved from the prototype's storyboard: a real desktop
 * actor and a real phone actor joined by a fake room that owns the assignment.
 * Every step sequence up to `depth` runs, and each step checks that both
 * screens agree with the link and never show the same role while paired.
 */
type Step = "up" | "down" | "blip" | "D.swap";
const STEP_SETS = {
  "clean drops only": ["up", "down", "D.swap"],
  "+ reconnect reordering (blip)": ["up", "down", "D.swap", "blip"],
} satisfies Record<string, Array<Step>>;

const panes = [
  { id: "sim", label: "Simulator" },
  { id: "log", label: "Log" },
];
const MANIFESTS = {
  "full (counter)": {
    name: "Counter",
    front: {},
    participate: {},
    emcee: { demo: true },
    toolPanes: panes,
  },
  "participate only, no panes": { name: "P-only", participate: {}, toolPanes: [] },
  "emcee only, no front": { name: "E-only", emcee: {}, toolPanes: panes },
  "no phone roles": { name: "Bare", front: {}, toolPanes: [] },
} satisfies Record<string, RoleManifest>;

function pairSim(manifest: RoleManifest, depth: number, steps: Array<Step>) {
  const failures = new Map<string, Array<Step>>();
  const run = (seq: Array<Step>) => {
    const d = createActor(demoShellMachine, { input: { formFactor: "desktop", manifest } }).start();
    const p = createActor(demoShellMachine, {
      input: { formFactor: "phone", manifest, invitedBy: "desktop" },
    }).start();
    let link = false;
    let room: Assignment = "normal";
    let conn = 0;
    d.on("session.swapRequested", (e) => {
      room = e.assignment;
      if (link) {
        p.send({ type: "session.assigned", assignment: room });
      }
    });
    const phoneConnects = () => {
      conn++;
      p.send({ type: "session.assigned", assignment: room });
      p.send({ type: "peer.joined", formFactor: "desktop", connectionId: "d" });
      d.send({ type: "peer.joined", formFactor: "phone", connectionId: `p${conn}` });
    };
    for (const [i, st] of seq.entries()) {
      if (st === "up" && !link) {
        link = true;
        phoneConnects();
      } else if (st === "down" && link) {
        link = false;
        p.send({ type: "self.disconnected" });
        d.send({ type: "peer.left", formFactor: "phone", connectionId: `p${conn}` });
      } else if (st === "blip" && link) {
        // the phone reconnects with a new connection id; the room reports the new join before the old close
        const old = conn;
        p.send({ type: "self.disconnected" });
        phoneConnects();
        d.send({ type: "peer.left", formFactor: "phone", connectionId: `p${old}` });
      } else if (st === "D.swap") {
        d.send({ type: "frame.swapped" });
      } else {
        // step not applicable: prune this sequence
        return;
      }
      const dl = deriveLayout(d.getSnapshot());
      const pl = deriveLayout(p.getSnapshot());
      const dPaired = d.getSnapshot().matches({ desktop: { session: { link: "paired" } } });
      const pPaired = p.getSnapshot().matches({ phone: { session: { link: "paired" } } });
      const check = (name: string, bad: boolean) => {
        const prev = failures.get(name);
        if (bad && (!prev || prev.length > i + 1)) {
          failures.set(name, seq.slice(0, i + 1));
        }
      };
      check("desktop thinks solo while link is up", link && !dPaired);
      check("phone thinks solo while link is up", link && !pPaired);
      check("desktop thinks paired while link is down", !link && dPaired);
      check("phone thinks paired while link is down", !link && pPaired);
      if (dl.kind === "stage" && dl.frame && pl.kind === "phoneRole" && dPaired && pPaired) {
        check(`frame and phone both show ${dl.frame.role}`, dl.frame.role === pl.role);
      }
    }
  };
  const rec = (seq: Array<Step>) => {
    run(seq);
    if (seq.length < depth) {
      for (const s of steps) {
        rec([...seq, s]);
      }
    }
  };
  rec([]);
  return [...failures.entries()].map(([invariant, path]) => ({ invariant, path }));
}

/** A case runs every sequence: about a second alone, and several times that while every package's tests run at once. */
const EVERY_SEQUENCE_TIMEOUT_MS = 30_000;

for (const [setName, steps] of Object.entries(STEP_SETS)) {
  for (const [manifestName, manifest] of Object.entries(MANIFESTS)) {
    test(
      `${setName}, ${manifestName}: no invariant failures to depth 6`,
      { timeout: EVERY_SEQUENCE_TIMEOUT_MS },
      () => {
        expect(pairSim(manifest, 6, steps)).toEqual([]);
      },
    );
  }
}
