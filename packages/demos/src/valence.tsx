import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/valence/screens";

/** The demo's participant: a fixed pid, so its bar follows a swap between devices. */
const PERSON = "person";

/** Valence in the demo shell: which screen plays each role, and which is a stand-in. */
export const demo: DemoManifest = {
  name: "Valence",
  front: { view: Front, demo: true },
  participate: { view: ({ uuid }) => <Participate pid={PERSON} uuid={uuid} /> },
  emcee: { view: Emcee },
  toolPanes: [],
};
