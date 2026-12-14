import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "demo-shell/react";
import type { DemoManifest } from "demo-shell/react";
import { Emcee, Front, Participate } from "seat-map/screens";

import "./index.css";
import { PERSON, ResetDemo, Simulator } from "./tools.tsx";

const manifest: DemoManifest = {
  name: "Seat Mapping",
  front: { view: Front, demo: true },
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
  </StrictMode>,
);
