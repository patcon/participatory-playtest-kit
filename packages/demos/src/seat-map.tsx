import type { DemoManifest } from "@workspace/demo-shell/react";
import { Toaster } from "@workspace/ui/components/toast";
import { NeighbourToasts } from "./neighbourToasts.tsx";
import { Emcee, Front, Participate } from "@workspace/seat-map/screens";
import { PERSON, ResetDemo, Simulator } from "@workspace/seat-map/tools";

/** Over every screen of the demo: the toasts naming the codes of the sims seated around the person. */
function Overlay({ uuid }: { uuid: string }) {
  return (
    <>
      <Toaster align="start" className="sm:right-auto sm:left-4" expanded maxVisible={4} />
      <NeighbourToasts uuid={uuid} />
    </>
  );
}

/**
 * Seat Mapping in the demo shell: which screen plays each role, the tool panes, and the
 * neighbour toasts. The person connects as `PERSON`, the pid the sims seat mid-grid.
 */
export const demo: DemoManifest = {
  name: "Seat Mapping",
  front: { view: Front },
  participate: { view: ({ uuid }) => <Participate pid={PERSON} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid="emcee" uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "reset", label: "Reset demo", view: ResetDemo },
  ],
  overlay: Overlay,
};
