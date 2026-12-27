import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { arrivals } from "@workspace/arrivals/feature";
import { counter } from "@workspace/counter/feature";
import { DemoApp } from "@workspace/demo-shell/react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import { demo as arrivalsDemo } from "@workspace/demos/arrivals";
import { demo as counterDemo } from "@workspace/demos/counter";
import { demo as imageCanvasDemo } from "@workspace/demos/image-canvas";
import { demo as matchmakingDemo } from "@workspace/demos/matchmaking";
import { demo as seatMapDemo } from "@workspace/demos/seat-map";
import { demo as tldrawDemo } from "@workspace/demos/tldraw";
import { demo as valenceCanvasDemo } from "@workspace/demos/valence-canvas";
import { demo as valenceDemo } from "@workspace/demos/valence";
import { demo as valenceStatementsDemo } from "@workspace/demos/valence-statements";
import { imageCanvas } from "@workspace/image-canvas/feature";
import { matchmaking } from "@workspace/matchmaking/feature";
import { seatMap } from "@workspace/seat-map/feature";
import { tldraw } from "@workspace/tldraw/feature";
import { valenceCanvas } from "@workspace/valence-canvas/feature";
import { valence } from "@workspace/valence/feature";
import { valenceStatements } from "@workspace/valence-statements/feature";
import { RequireSecureContext } from "@workspace/ui/components/require-secure-context";

import "./index.css";

/** Each feature's demo, mounted at `/<feature name>`, where it starts its own sessions. */
const DEMOS = new Map<string, DemoManifest>([
  [counter.name, counterDemo],
  [arrivals.name, arrivalsDemo],
  [seatMap.name, seatMapDemo],
  [matchmaking.name, matchmakingDemo],
  [valence.name, valenceDemo],
  [valenceStatements.name, valenceStatementsDemo],
  [valenceCanvas.name, valenceCanvasDemo],
  [imageCanvas.name, imageCanvasDemo],
  [tldraw.name, tldrawDemo],
]);

/** `/` lists the demos; `/<feature>/...` is that feature's demo app; anything else is not found. */
function App() {
  const [name] = location.pathname.split("/").filter(Boolean);
  if (name === undefined) {
    return <DemoList />;
  }
  const demo = DEMOS.get(name);
  return demo ? <DemoApp base={`/${name}`} manifest={demo} /> : <NotFound />;
}

function DemoList() {
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-lg font-medium">Demos</h1>
      <ul className="flex flex-col gap-2">
        {[...DEMOS].map(([name, demo]) => (
          <li key={name}>
            <a
              className="flex h-10 items-center rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              href={`/${name}`}
            >
              {demo.name}
            </a>
          </li>
        ))}
      </ul>
      <a
        className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        href="https://github.com/patcon/participatory-playtest-kit"
      >
        Source on GitHub
      </a>
    </main>
  );
}

function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center text-sm text-muted-foreground">
      Not found.{" "}
      <a className="underline" href="/">
        See every demo
      </a>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RequireSecureContext>
      <App />
    </RequireSecureContext>
  </StrictMode>,
);
