import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/counter/screens";
import { Simulator } from "@workspace/counter/tools";

/**
 * The demo's two participants: the session's person, and the emcee taking part from their
 * preview. Each is a fixed pid, so its count follows a swap between devices.
 */
const DEMO_PIDS = { person: "person", emcee: "emcee" };

/** Stands in for a demo tool. */
function Placeholder() {
  return <p className="text-sm text-muted-foreground">[Placeholder pane]</p>;
}

/** The counter in the demo shell: which screen plays each role, which is a stand-in, and the tool panes. */
export const demo: DemoManifest = {
  name: "Counter",
  front: { view: Front, demo: true },
  participate: { view: ({ uuid }) => <Participate pid={DEMO_PIDS.person} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid={DEMO_PIDS.emcee} uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "demo-tool", label: "Demo Tool", view: Placeholder },
  ],
};
