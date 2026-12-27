import { useState } from "react";
import type { RefObject } from "react";
import { readStream } from "@workspace/room/client";
import { TouchCanvas } from "@workspace/touch-canvas/react";
import type { AxisLabels } from "@workspace/valence/feature";
import { createCursorColors } from "./cursorColors.ts";
import type { CanvasSettings, Touch } from "./feature.ts";
import type { Corner } from "./geometry.ts";
import type { Streams } from "./streams.ts";

const NO_VALENCES: ReadonlyMap<string, number | null> = new Map<string, number | null>();

/** Where each corner's word sits: as `CORNERS` has them, its outer edge at the corner. */
const PLACES: Record<Corner, string> = {
  positive: "top-[5%] right-[5%] text-right",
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
 * its phone sends, so at a coarse resolution it's one of a few. Moving a phone's own finger
 * re-renders only when another word stands out.
 */
export function CornerCanvas({
  streams,
  settings,
  labels,
  mine,
  onTouch,
}: {
  /** Whose cursors to show; none without. */
  streams: Streams | undefined;
  settings: CanvasSettings;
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
      me={mine?.pid}
      onTouch={onTouch}
      ratio={null}
      streams={streams}
    >
      {labels && <Words at={mine?.word ?? null} labels={labels} />}
    </TouchCanvas>
  );
}
