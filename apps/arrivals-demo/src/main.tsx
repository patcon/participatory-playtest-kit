import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DemoApp } from "@workspace/demo-shell/react";
import { demo } from "@workspace/demos/arrivals";

import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoApp manifest={demo} />
  </StrictMode>,
);
