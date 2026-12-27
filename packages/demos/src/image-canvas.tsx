import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/image-canvas/screens";
import { Simulator } from "@workspace/image-canvas/tools";

/** The image canvas in the demo shell: which screen plays each role (none a stand-in), and the tool pane. */
export const demo: DemoManifest = {
  name: "Image Canvas",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [{ id: "sim", label: "Simulator", view: Simulator }],
};
