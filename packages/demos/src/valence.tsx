import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/valence/screens";
import { Data, Simulator } from "@workspace/valence/tools";

/**
 * The demo's two participants: the session's person, and the emcee taking part from their
 * preview. Each is a fixed pid, so its bar follows a swap between devices.
 */
const DEMO_PIDS = { person: "person", emcee: "emcee" };

/** Valence in the demo shell: which screen plays each role, which is a stand-in, and the tool panes. */
export const demo: DemoManifest = {
  name: "Valence",
  front: { view: Front, demo: true },
  participate: { view: ({ uuid }) => <Participate pid={DEMO_PIDS.person} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid={DEMO_PIDS.emcee} uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "data", label: "Data", view: Data },
  ],
};
