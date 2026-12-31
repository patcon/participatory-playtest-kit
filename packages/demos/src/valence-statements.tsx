import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/valence-statements/screens";
import { Data, Simulator } from "@workspace/valence-statements/tools";

/** Valence statements in the demo shell: which screen plays each role (none a stand-in), and the tool panes. */
export const demo: DemoManifest = {
  name: "Valence Gyro (Statements)",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "data", label: "Data", view: Data },
  ],
};
