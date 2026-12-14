import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "@workspace/demo-shell/react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import { Toaster } from "@workspace/ui/components/toast";
import { Emcee, Front, Participate } from "@workspace/seat-map/screens";

import "./index.css";
import { NeighbourToasts } from "./neighbourToasts.tsx";
import { PERSON, ResetDemo, Simulator } from "@workspace/seat-map/tools";

const manifest: DemoManifest = {
  name: "Seat Mapping",
  front: { view: Front },
  participate: { view: ({ uuid }) => <Participate pid={PERSON} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid="emcee" uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "reset", label: "Reset demo", view: ResetDemo },
  ],
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoApp manifest={manifest} />
    <Toaster align="start" className="sm:right-auto sm:left-4" expanded maxVisible={4} />
    <NeighbourToasts />
  </StrictMode>,
);
