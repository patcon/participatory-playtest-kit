import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "@workspace/demo-shell/react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/arrivals/screens";
import { ResetDemo, Simulator } from "@workspace/arrivals/tools";

import "./index.css";

const DEMO_PIDS = { person: "person", emcee: "emcee" };

const manifest: DemoManifest = {
  name: "Arrivals",
  front: { view: Front },
  participate: { view: ({ uuid }) => <Participate pid={DEMO_PIDS.person} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid={DEMO_PIDS.emcee} uuid={uuid} /> },
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "reset", label: "Reset demo", view: ResetDemo },
  ],
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoApp manifest={manifest} />
  </StrictMode>,
);
