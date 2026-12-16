import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/matchmaking/screens";
import { Data, Participants, ResetDemo, Simulator } from "@workspace/matchmaking/tools";

/**
 * The demo's two participants: the session's person, and the emcee taking part from their
 * preview. Each is a fixed pid, so a group and cue follow a swap between devices.
 */
const DEMO_PIDS = { person: "person", emcee: "emcee" };

/**
 * Matchmaking in the demo shell: which screen plays each role, and the tool panes that were the
 * playtest kit's /demo page: the sims and a card for everyone in the room, then the data diversity matching reads, with Reset demo beside them. The
 * next round's config is the emcee's Configuration tool.
 */
export const demo: DemoManifest = {
  name: "Matchmaking",
  front: { view: Front },
  participate: { view: ({ uuid }) => <Participate pid={DEMO_PIDS.person} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid={DEMO_PIDS.emcee} uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "participants", label: "Participants", view: Participants },
    { id: "data", label: "Data", view: Data },
  ],
  reset: ResetDemo,
};
