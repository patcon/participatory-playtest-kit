import type { DataInput } from "@workspace/datasets";
import { DataLegend } from "@workspace/ui/components/data-legend";
import { useDarkMode } from "@workspace/ui/hooks/use-dark-mode";
import { ValenceTraces } from "@workspace/valence-traces";
import type { Traces as Ring } from "@workspace/valence-traces/traces";
import type { FrontDisplay } from "../display.ts";
import { useClusters, usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { valenceRgb } from "../remote/lib/valenceColor.ts";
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
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg" data-testid="traces">
      <ValenceTraces
        {...display.traces}
        style={{ ...style, colorBy: { ...style.colorBy, cursor: "cursor", chord: "cursor" } }}
        colorOf={(v) => valenceRgb(v, false, dark ? "grey" : "white")}
        cursors={cursors}
        edges={edges}
        reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches}
        theme={dark ? "dark" : "light"}
        traces={ring}
      />
      {legend && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-background/80 p-2">
          <DataLegend colours={legend} />
        </div>
      )}
    </div>
  );
}
