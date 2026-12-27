import { useState } from "react";
import { TouchCanvas } from "@workspace/touch-canvas/react";
import type { AxisLabels } from "@workspace/valence/feature";
import { valenceColor } from "@workspace/valence/parts";
import type { CanvasSettings, Point, Touch } from "./feature.ts";
import { cornerAt, valenceAt } from "./geometry.ts";
import type { Corner } from "./geometry.ts";
import type { Streams } from "./streams.ts";

const colorAt = (point: Point) => valenceColor(valenceAt(point));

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

/**
 * The touch canvas with the axis's words in its corners, coloured by the valence of each place. The
 * word nearest a phone's own finger stands out, so moving it re-renders only at another corner.
 */
export function CornerCanvas({
  streams,
  settings,
  labels,
  me,
  onTouch,
}: {
  /** Whose cursors to show; none without. */
  streams: Streams | undefined;
  settings: CanvasSettings;
  labels: AxisLabels | null;
  me?: string;
  onTouch?: (touch: Touch) => void;
}) {
  const [corner, setCorner] = useState<Corner | null>(null);
  return (
    <TouchCanvas
      colorAt={colorAt}
      cursors={settings}
      me={me}
      onTouch={
        onTouch &&
        ((at) => {
          setCorner(at && cornerAt(at));
          onTouch(at);
        })
      }
      ratio={null}
      streams={streams}
    >
      {labels && <Words at={corner} labels={labels} />}
    </TouchCanvas>
  );
}
