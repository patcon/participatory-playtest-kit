import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/valence/screens";
import { Simulator } from "@workspace/valence/tools";

/** The demo's participant: a fixed pid, so its bar follows a swap between devices. */
const PERSON = "person";

/** Valence in the demo shell: which screen plays each role, which is a stand-in, and the tool panes. */
export const demo: DemoManifest = {
  name: "Valence",
  front: { view: Front, demo: true },
  participate: { view: ({ uuid }) => <Participate pid={PERSON} uuid={uuid} /> },
  emcee: { view: Emcee },
  toolPanes: [{ id: "sim", label: "Simulator", view: Simulator }],
};
