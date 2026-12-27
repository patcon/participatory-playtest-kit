import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/tldraw/screens";
import { Simulator } from "@workspace/tldraw/tools";

/** The shared canvas in the demo shell: which screen plays each role, and the tool panes. */
export const demo: DemoManifest = {
  name: "Tldraw",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [{ id: "sim", label: "Simulator", view: Simulator }],
};
