import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "@workspace/demo-shell/react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import { Emcee, Front, Participate } from "@workspace/counter/screens";
import { Simulator } from "@workspace/counter/tools";

import "./index.css";
import { Placeholder } from "./tools.tsx";

/**
 * The demo's two participants: the session's person, and the emcee taking part from their
 * preview. Each is a fixed pid, so its count follows a swap between devices.
 */
const DEMO_PIDS = { person: "person", emcee: "emcee" };

const manifest: DemoManifest = {
  name: "Counter",
  front: { view: Front, demo: true },
  participate: { view: ({ uuid }) => <Participate pid={DEMO_PIDS.person} uuid={uuid} /> },
  emcee: { view: ({ uuid }) => <Emcee previewPid={DEMO_PIDS.emcee} uuid={uuid} /> },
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
