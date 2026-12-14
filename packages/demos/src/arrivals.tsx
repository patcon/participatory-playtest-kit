import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/arrivals/screens";
import { ResetDemo, Simulator } from "@workspace/arrivals/tools";

/** The demo's two participants, each a fixed pid, so a count follows a swap between devices. */
const DEMO_PIDS = { person: "person", emcee: "emcee" };

/** Arrivals in the demo shell: which screen plays each role, and the tool panes. */
export const demo: DemoManifest = {
  name: "Arrivals",
  front: { view: Front },
  participate: { view: ({ uuid }) => <Participate pid={DEMO_PIDS.person} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid={DEMO_PIDS.emcee} uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "reset", label: "Reset demo", view: ResetDemo },
  ],
};
