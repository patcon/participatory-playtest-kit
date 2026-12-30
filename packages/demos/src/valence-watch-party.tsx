import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/valence-watch-party/screens";
import { Simulator } from "@workspace/valence-watch-party/tools";

/** The valence watch party in the demo shell: which screen plays each role (none a stand-in), and the tool pane. */
export const demo: DemoManifest = {
  name: "Valence Watch Party",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [{ id: "sim", label: "Simulator", view: Simulator }],
};
