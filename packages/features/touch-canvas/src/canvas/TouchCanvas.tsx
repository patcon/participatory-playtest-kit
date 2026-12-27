import { useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";
import { readStream } from "@workspace/room/client";
import { useCanvasFrames } from "@workspace/ui/hooks/effects/use-canvas-frames";
import type { AxisLabels } from "@workspace/valence/feature";
import type { CanvasSettings } from "../feature.ts";
import { cornerAt } from "../geometry.ts";
import type { Corner } from "../geometry.ts";
import type { Touch } from "../report.ts";
import type { Streams } from "../streams.ts";
import { createPainter } from "./painter.ts";

/** A share of the canvas, held to its edges. */
const share = (v: number) => Math.max(0, Math.min(1, v));

const NO_TOUCHES: ReadonlyMap<string, Touch> = new Map<string, Touch>();

/** Everyone's cursors, read from the stream every frame rather than through React. */
function Cursors({
  streams,
  me,
  mine,
  settings,
}: {
  /** Whose cursors to show; none without. */
  streams: Streams | undefined;
  me: string | undefined;
  mine: RefObject<Touch>;
  settings: CanvasSettings;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paint] = useState(createPainter);
  useCanvasFrames(canvas, (ctx, dt, width, height) => {
    paint(ctx, dt, {
      width,
      height,
      touches: streams ? readStream(streams, "touch") : NO_TOUCHES,
      mine: me === undefined ? undefined : { pid: me, touch: mine.current },
      avatars: settings.avatars,
      coloured: settings.image === null,
    });
  });
  return <canvas className="absolute inset-0 size-full" data-testid="cursors" ref={canvas} />;
}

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
 * The shared canvas: everyone's cursors over the axis's words in the corners and the emcee's image,
 * whose shape it takes, as large as fits; without one it fills its box. Places on it are shares of
 * its size, so they mean the same on every screen. With `onTouch` it's a phone's: a finger anywhere
 * in the box moves `me`'s cursor, held to the canvas's edge, and lifting it says null. Moving a
 * finger re-renders nothing until it's in another corner.
 */
export function TouchCanvas({
  streams,
  settings,
  labels,
  me,
  onTouch,
}: {
  streams: Streams | undefined;
  settings: CanvasSettings;
  labels: AxisLabels | null;
  me?: string;
  onTouch?: (touch: Touch) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const mine = useRef<Touch>(null);
  /** The finger down first; any other is ignored until it lifts. */
  const finger = useRef<number>(null);
  const [corner, setCorner] = useState<Corner | null>(null);
  /** The image's width over its height, once it's loaded, and which image that was. */
  const [loaded, setLoaded] = useState<{ url: string; ratio: number } | null>(null);
  const ratio = loaded !== null && loaded.url === settings.image ? loaded.ratio : null;

  const touch = (at: Touch) => {
    mine.current = at;
    setCorner(at && cornerAt(at));
    onTouch?.(at);
  };
  const follow = (event: PointerEvent) => {
    const rect = stage.current?.getBoundingClientRect();
    if (event.pointerId === finger.current && rect) {
      touch({
        x: share((event.clientX - rect.left) / rect.width),
        y: share((event.clientY - rect.top) / rect.height),
      });
    }
  };
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (finger.current === null) {
      finger.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      follow(event);
    }
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerId === finger.current) {
      finger.current = null;
      touch(null);
    }
  };

  return (
    <div
      className="@container-size grid size-full touch-none place-items-center overflow-hidden select-none"
      data-testid="touch-canvas"
      {...(onTouch && {
        onContextMenu: (event) => event.preventDefault(),
        onLostPointerCapture: lift,
        onPointerCancel: lift,
        onPointerDown: press,
        onPointerMove: follow,
        onPointerUp: lift,
      })}
    >
      <div
        className={`relative text-[clamp(1rem,4cqmin,3rem)] ${ratio === null ? "size-full" : ""}`}
        ref={stage}
        style={
          ratio === null
            ? undefined
            : { aspectRatio: ratio, width: `min(100cqw, ${100 * ratio}cqh)` }
        }
      >
        {settings.image !== null && (
          <img
            alt=""
            className="absolute inset-0 size-full object-contain"
            draggable={false}
            key={settings.image}
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
              if (settings.image !== null && naturalWidth > 0 && naturalHeight > 0) {
                setLoaded({ url: settings.image, ratio: naturalWidth / naturalHeight });
              }
            }}
            referrerPolicy="no-referrer"
            src={settings.image}
          />
        )}
        {labels && <Words at={corner} labels={labels} />}
        <Cursors me={me} mine={mine} settings={settings} streams={streams} />
      </div>
    </div>
  );
}
