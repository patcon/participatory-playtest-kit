import { useState } from "react";
import type { RefObject } from "react";
import { readStream } from "@workspace/room/client";
import type { StreamStore } from "@workspace/room/client";
import type { Touch } from "@workspace/touch-canvas";
import { TouchCanvas } from "@workspace/touch-canvas/react";
import type { AxisLabels, Valence } from "@workspace/valence/feature";
import { createCursorColors } from "./cursorColors.ts";
import type { ValenceCursorSettings } from "./feature.ts";
import type { Corner } from "./geometry.ts";

const NO_VALENCES: ReadonlyMap<string, number | null> = new Map<string, number | null>();

/** Where each corner's word sits: as `CORNERS` has them, its outer edge at the corner, but clear of a phone's header. */
const PLACES: Record<Corner, string> = {
  positive: "top-[max(5%,var(--canvas-header,0px))] right-[5%] text-right",
  negative: "bottom-[5%] left-[5%]",
  neutral: "right-[5%] bottom-[5%] text-right",
};

/** The axis's words in their corners, the one `at` stands out. */
function Words({ labels, at }: { labels: AxisLabels; at: Corner | null }) {
  return (["positive", "negative", "neutral"] as const).map((corner) => (
    <span
      className={`absolute font-semibold uppercase transition-[opacity,scale] ${PLACES[corner]} ${at === corner ? "scale-110" : at === null ? "opacity-80" : "opacity-40"}`}
      data-active={at === corner}
      key={corner}
    >
      {labels[corner]}
    </span>
  ));
}

/** This phone, the valence it last sent, and the word that stands out for its finger. */
export interface Mine {
  pid: string;
  valence: RefObject<number | null>;
  word: Corner | null;
}

/**
 * The touch canvas with the axis's words in its corners, each cursor in the colour of the valence
 * its phone sends, so at a coarse resolution it's one of a few, or grey if the emcee says so. Moving a phone's own finger
 * re-renders only when another word stands out.
 */
export function CornerCanvas<S extends { touch: Touch; valence: Valence }>({
  streams,
  settings,
  labels,
  mine,
  onTouch,
}: {
  /** Whose cursors to show; none without. */
  streams: StreamStore<S> | undefined;
  settings: ValenceCursorSettings;
  labels: AxisLabels | null;
  mine?: Mine;
  onTouch?: (touch: Touch) => void;
}) {
  const [colors] = useState(createCursorColors);
  return (
    <TouchCanvas
      colorsAfter={(dt) => {
        const valences = streams ? readStream(streams, "valence") : NO_VALENCES;
        return colors(
          mine ? new Map([...valences, [mine.pid, mine.valence.current]]) : valences,
          dt,
        );
      }}
      cursors={settings}
      grey={!settings.colorByValence}
      me={mine?.pid}
      onTouch={onTouch}
      ratio={null}
      streams={streams}
    >
      {labels && <Words at={mine?.word ?? null} labels={labels} />}
    </TouchCanvas>
  );
}
