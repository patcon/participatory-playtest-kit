import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/arrivals/screens";
import { ResetDemo, Simulator } from "@workspace/arrivals/tools";

/** Arrivals in the demo shell: which screen plays each role, and the tool panes. */
export const demo: DemoManifest = {
  name: "Arrivals",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [{ id: "sim", label: "Simulator", view: Simulator }],
  reset: ResetDemo,
};
