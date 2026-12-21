import { useState } from "react";
import type { ReactNode } from "react";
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
 * colours from the room's live groups or a data column (with its legend). It draws no edges: v4.0
 * drew none, and the room's kNN graph goes to the emcee's export instead.
 * Cursors and chords wear each phone's colour (its valence's when it's coloured by valence, the idle
 * yellow while idle); trails and fills keep valence's, so the history still reads as valence.
 * The front loads this with `import()`, so only a page showing traces downloads three.js. With
 * reduced motion the camera cuts between views and chords between geometries; trails still move.
 * Its background and guides follow the page's light or dark mode, and in light mode a valence of 0
 * is white rather than the dark grey, fading into the background as a diverging scale does.
 * Buttons in the bottom right switch the view and geometry on this screen only, never the emcee's
 * options. The emcee's pick still wins: when the emcee changes the view or the geometry, this screen
 * shows the new one and forgets its own pick of it. `controls`, such as the sound toggle, go before
 * them.
 */
export function Traces({
  ring,
  streams,
  display,
  inputs,
  controls,
}: {
  ring: Ring;
  streams: Streams;
  display: Extract<FrontDisplay, { kind: "traces" }>;
  inputs: ReadonlyArray<DataInput>;
  controls?: ReactNode;
}) {
  const phones = usePhones(streams);
  const clusters = useClusters(streams);
  const dark = useDarkMode();
  const { cursors, legend } = traceScene({ phones, clusters, display, inputs });
  const { style, view: emceeView, geometry: emceeGeometry } = display.traces;
  const [own, setOwn] = useState<{ view?: ViewMode; geometry?: GeoMode }>({});
  // The emcee's last pick, to forget this screen's own pick of whichever the emcee changes, set
  // while rendering as React's docs keep information from previous renders.
  const [emcee, setEmcee] = useState({ view: emceeView, geometry: emceeGeometry });
  if (emcee.view !== emceeView || emcee.geometry !== emceeGeometry) {
    setEmcee({ view: emceeView, geometry: emceeGeometry });
    setOwn({
      view: emcee.view === emceeView ? own.view : undefined,
      geometry: emcee.geometry === emceeGeometry ? own.geometry : undefined,
    });
  }
  const shown = { view: own.view ?? emceeView, geometry: own.geometry ?? emceeGeometry };
  return (
    <div className="@container absolute inset-0 overflow-hidden" data-testid="traces">
      <ValenceTraces
        {...display.traces}
        geometry={shown.geometry}
        style={{ ...style, colorBy: { ...style.colorBy, cursor: "cursor", chord: "cursor" } }}
        colorOf={(v) => valenceRgb(v, { zero: dark ? "grey" : "white" })}
        cursors={cursors}
        reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches}
        theme={dark ? "dark" : "light"}
        traces={ring}
        view={shown.view}
      />
      <TraceSwitches
        before={controls}
        geometry={shown.geometry}
        onGeometry={(geometry) => setOwn({ ...own, geometry })}
        onView={(view) => setOwn({ ...own, view })}
        view={shown.view}
      />
      {legend && (
        <div className="pointer-events-none absolute bottom-8 left-8 rounded-md bg-background/80 p-2">
          <DataLegend colours={legend} />
        </div>
      )}
    </div>
  );
}
