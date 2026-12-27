import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "@workspace/demo-shell/react";
import { demo } from "@workspace/demos/valence-statements";
import { RequireSecureContext } from "@workspace/ui/components/require-secure-context";

import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RequireSecureContext>
      <DemoApp manifest={demo} />
    </RequireSecureContext>
  </StrictMode>,
);
