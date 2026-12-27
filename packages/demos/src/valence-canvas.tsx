import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/valence-canvas/screens";
import { Data, Simulator } from "@workspace/valence-canvas/tools";

/** The valence canvas in the demo shell: which screen plays each role (none a stand-in), and the tool panes. */
export const demo: DemoManifest = {
  name: "Valence Canvas",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "data", label: "Data", view: Data },
  ],
};
