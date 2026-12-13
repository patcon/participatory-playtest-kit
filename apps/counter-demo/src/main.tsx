import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "demo-shell/react";
import type { DemoManifest } from "demo-shell/react";

import "@workspace/ui/globals.css";
import { Emcee, Front, Participate, Placeholder, Simulator } from "./views.tsx";

const manifest: DemoManifest = {
  name: "Counter",
  front: { view: Front, demo: true },
  participate: { view: Participate },
  emcee: { view: Emcee },
  phoneZoom: false,
  toolPanes: [
    { id: "sim", label: "Simulator", view: Simulator },
    { id: "demo-tool", label: "Demo Tool", view: Placeholder },
  ],
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoApp manifest={manifest} />
  </StrictMode>,
);
