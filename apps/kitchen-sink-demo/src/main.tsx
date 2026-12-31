import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { arrivals } from "@workspace/arrivals/feature";
import { counter } from "@workspace/counter/feature";
import { DemoApp } from "@workspace/demo-shell/react";
import { demo as arrivalsDemo } from "@workspace/demos/arrivals";
import { demo as counterDemo } from "@workspace/demos/counter";
import { demo as imageCanvasDemo } from "@workspace/demos/image-canvas";
import { demo as matchmakingDemo } from "@workspace/demos/matchmaking";
import { demo as seatMapDemo } from "@workspace/demos/seat-map";
import { demo as tldrawDemo } from "@workspace/demos/tldraw";
import { demo as valenceCanvasDemo } from "@workspace/demos/valence-canvas";
import { demo as valenceDemo } from "@workspace/demos/valence";
import { demo as valenceStatementsDemo } from "@workspace/demos/valence-statements";
import { demo as valenceWatchPartyDemo } from "@workspace/demos/valence-watch-party";
import { imageCanvas } from "@workspace/image-canvas/feature";
import { matchmaking } from "@workspace/matchmaking/feature";
import { seatMap } from "@workspace/seat-map/feature";
import { tldraw } from "@workspace/tldraw/feature";
import { valenceCanvas } from "@workspace/valence-canvas/feature";
import { valence } from "@workspace/valence/feature";
import { valenceStatements } from "@workspace/valence-statements/feature";
import { valenceWatchParty } from "@workspace/valence-watch-party/feature";
import { RequireSecureContext } from "@workspace/ui/components/require-secure-context";

import { DemoList } from "./DemoList";
import type { Demo } from "./DemoList";
import {
  ArrivalsDrawing,
  CounterDrawing,
  ImageCanvasDrawing,
  MatchmakingDrawing,
  SeatMapDrawing,
  TldrawDrawing,
  ValenceCanvasDrawing,
  ValenceDrawing,
  ValenceStatementsDrawing,
  ValenceWatchPartyDrawing,
} from "./drawings";

import "./index.css";

/** A video on YouTube, opened in the playlist of them all. */
const inPlaylist = (id: string) => `https://www.youtube.com/watch?v=${id}&list=PLMF6WzJQ6_nE`;

/** Each feature's demo, mounted at `/<feature name>`, where it starts its own sessions, and its card on `/`. */
const DEMOS = new Map<string, Demo>([
  [
    counter.name,
    {
      manifest: counterDemo,
      description:
        "An example activity that shows the demo layout, not one meant for a real event. Taps on phones add to a total on the front screen.",
      Drawing: CounterDrawing,
    },
  ],
  [
    arrivals.name,
    {
      manifest: arrivalsDemo,
      description: "Counts people as they join, and starts the activity once enough are ready.",
      Drawing: ArrivalsDrawing,
      videos: [
        { href: inPlaylist("3vYRhipi8cQ"), label: "Deep Note" },
        { href: inPlaylist("9yf2GOCJGaM"), label: "Jungle" },
      ],
    },
  ],
  [
    seatMap.name,
    {
      manifest: seatMapDemo,
      description:
        "People enter the codes of those sitting next to them, which builds a map of the room. Then sweeping a pointer over the map makes specific phones light up, play sounds or vibrate.",
      Drawing: SeatMapDrawing,
      videos: [{ href: inPlaylist("5dyC_nBrnPw") }],
    },
  ],
  [
    matchmaking.name,
    {
      manifest: matchmakingDemo,
      description:
        "Splits the room into small groups, who find each other by a shared colour, avatar, birdsong or haptic vibration pattern.",
      Drawing: MatchmakingDrawing,
    },
  ],
  [
    valence.name,
    {
      manifest: valenceDemo,
      description:
        "People tilt or touch their phone to express a positive or negative reaction, and the front screen charts everyone live.",
      Drawing: ValenceDrawing,
    },
  ],
  [
    valenceStatements.name,
    {
      manifest: valenceStatementsDemo,
      description:
        "People respond to a list of statements, one at a time, and the emcee saves everyone's answers to each.",
      Drawing: ValenceStatementsDrawing,
    },
  ],
  [
    valenceCanvas.name,
    {
      manifest: valenceCanvasDemo,
      description:
        "Everyone moves a finger on a shared canvas with positive, negative and neutral in its corners.",
      Drawing: ValenceCanvasDrawing,
    },
  ],
  [
    valenceWatchParty.name,
    {
      manifest: valenceWatchPartyDemo,
      description:
        "A video on the front screen plays only while enough people keep a finger on their phones.",
      Drawing: ValenceWatchPartyDrawing,
      videos: [{ href: inPlaylist("MCpWAGEG3EI") }],
    },
  ],
  [
    imageCanvas.name,
    {
      manifest: imageCanvasDemo,
      description:
        "Everyone points at the same picture, and the front screen shows where each finger is.",
      Drawing: ImageCanvasDrawing,
    },
  ],
  [
    tldraw.name,
    {
      manifest: tldrawDemo,
      description: "A shared whiteboard, built with tldraw, that people draw on from their phones.",
      Drawing: TldrawDrawing,
    },
  ],
]);

/** `/` lists the demos; `/<feature>/...` is that feature's demo app; anything else is not found. */
function App() {
  const [name] = location.pathname.split("/").filter(Boolean);
  if (name === undefined) {
    return <DemoList demos={[...DEMOS]} />;
  }
  const demo = DEMOS.get(name);
  return demo ? <DemoApp base={`/${name}`} manifest={demo.manifest} /> : <NotFound />;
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
