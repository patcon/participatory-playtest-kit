import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/counter/screens";
import { Simulator } from "@workspace/counter/tools";

/** Stands in for a demo tool. */
function Placeholder() {
  return <p className="text-sm text-muted-foreground">[Placeholder pane]</p>;
}

/** The counter in the demo shell: which screen plays each role, which is a stand-in, and the tool panes. */
export const demo: DemoManifest = {
  name: "Counter",
  front: { view: Front, demo: true },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "demo-tool", label: "Demo Tool", view: Placeholder },
  ],
};
