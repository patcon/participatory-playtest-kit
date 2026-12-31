import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/matchmaking/screens";
import { Data, Participants, ResetDemo, Simulator } from "@workspace/matchmaking/tools";

/**
 * Matchmaking in the demo shell: which screen plays each role, and the tool panes that were the
 * playtest kit's /demo page: the sims and a card for everyone in the room, then the data diversity matching reads, with Reset demo beside them. The
 * next round's config is the emcee's Configuration tool.
 */
export const demo: DemoManifest = {
  name: "Group Matchmaking",
  front: { view: Front },
  participate: { view: Participate },
  emcee: { view: Emcee },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "participants", label: "Participants", view: Participants },
    { id: "data", label: "Data", view: Data },
  ],
  reset: ResetDemo,
};
