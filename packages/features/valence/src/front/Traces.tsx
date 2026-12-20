import { useState } from "react";
import type { DataInput } from "@workspace/datasets";
import { DataLegend } from "@workspace/ui/components/data-legend";
import { useDarkMode } from "@workspace/ui/hooks/use-dark-mode";
import { ValenceTraces } from "@workspace/valence-traces";
import type { GeoMode, ViewMode } from "@workspace/valence-traces/settings";
import type { Traces as Ring } from "@workspace/valence-traces/traces";
import type { FrontDisplay } from "../display.ts";
import { useClusters, usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { valenceRgb } from "../remote/lib/valenceColor.ts";
import { TraceSwitches } from "./TraceSwitches.tsx";
import { traceScene } from "./traceScene.ts";

/**
 * Every phone's valence as a trace from the front's ring, in the emcee's options: slots, groups and
 * colours from the room's live groups or a data column (with its legend), and the kNN graph's edges.
 * Cursors and chords wear each phone's colour (its valence's when it's coloured by valence, the idle
 * yellow while idle); trails and fills keep valence's, so the history still reads as valence.
 * The front loads this with `import()`, so only a page showing traces downloads three.js. With
 * reduced motion the camera cuts between views and chords between geometries; trails still move.
 * Its background and guides follow the page's light or dark mode, and in light mode a valence of 0
 * is white rather than the dark grey, fading into the background as a diverging scale does.
 * Buttons in the bottom right switch the view and geometry on this screen only, as the front can't
 * act: until the emcee picks another view or geometry, which it then shows.
 */
export function Traces({
  ring,
  streams,
  display,
  inputs,
}: {
  ring: Ring;
  streams: Streams;
  display: Extract<FrontDisplay, { kind: "traces" }>;
  inputs: ReadonlyArray<DataInput>;
}) {
  const phones = usePhones(streams);
  const clusters = useClusters(streams);
  const dark = useDarkMode();
  const { cursors, edges, legend } = traceScene({ phones, clusters, display, inputs });
  const { style } = display.traces;
  const picked = { view: display.traces.view, geometry: display.traces.geometry };
  const [own, setOwn] = useState<{ over: typeof picked; view: ViewMode; geometry: GeoMode }>();
  const shown =
    own && own.over.view === picked.view && own.over.geometry === picked.geometry ? own : picked;
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg" data-testid="traces">
      <ValenceTraces
        {...display.traces}
        geometry={shown.geometry}
        style={{ ...style, colorBy: { ...style.colorBy, cursor: "cursor", chord: "cursor" } }}
        colorOf={(v) => valenceRgb(v, { zero: dark ? "grey" : "white" })}
        cursors={cursors}
        edges={edges}
        reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches}
        theme={dark ? "dark" : "light"}
        traces={ring}
        view={shown.view}
      />
      <TraceSwitches
        geometry={shown.geometry}
        onGeometry={(geometry) => setOwn({ over: picked, view: shown.view, geometry })}
        onView={(view) => setOwn({ over: picked, view, geometry: shown.geometry })}
        view={shown.view}
      />
      {legend && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-background/80 p-2">
          <DataLegend colours={legend} />
        </div>
      )}
    </div>
  );
}
