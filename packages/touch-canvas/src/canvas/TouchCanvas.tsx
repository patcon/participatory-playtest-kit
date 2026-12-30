import { useRef, useState } from "react";
import type { PointerEvent, ReactNode, RefObject } from "react";
import { readStream } from "@workspace/room/client";
import type { StreamStore } from "@workspace/room/client";
import { useCanvasFrames } from "@workspace/ui/hooks/effects/use-canvas-frames";
import type { CursorSettings } from "../cursors.ts";
import { share } from "../point.ts";
import type { Touch } from "../point.ts";
import { createPainter } from "./painter.ts";

const NO_TOUCHES: ReadonlyMap<string, Touch> = new Map<string, Touch>();

interface CursorsProps<S extends { touch: Touch }> {
  /** Whose cursors to show, on the `touch` channel; none without. */
  streams: StreamStore<S> | undefined;
  cursors: CursorSettings;
  /** Whose finger this phone's own is. */
  me?: string;
  /**
   * Every cursor's colour, by pid, asked for each frame with the seconds since the last, so colours
   * can fade; the same map while none changes. A phone's own also tints its canvas. Without it
   * cursors are grey, and nothing's tinted.
   */
  colorsAfter?: (dt: number) => ReadonlyMap<string, string>;
  /** Draws cursors grey all the same, so `colorsAfter` only tints. */
  grey?: boolean;
}

/** Everyone's cursors, read from the stream every frame rather than through React. */
function Cursors<S extends { touch: Touch }>({
  streams,
  cursors: { avatars, sizePercent },
  me,
  mine,
  colorsAfter,
  grey = false,
}: CursorsProps<S> & { mine: RefObject<Touch> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paint] = useState(createPainter);
  useCanvasFrames(canvas, (ctx, dt, width, height) => {
    paint(ctx, dt, {
      width,
      height,
      touches: streams ? readStream(streams, "touch") : NO_TOUCHES,
      mine: me === undefined ? undefined : { pid: me, touch: mine.current },
      avatars,
      sizePercent,
      colors: colorsAfter?.(dt),
      grey,
    });
  });
  return <canvas className="absolute inset-0 size-full" data-testid="cursors" ref={canvas} />;
}

/**
 * The shared canvas: everyone's cursors over `children`, in a box of `ratio`'s shape, as large as
 * fits, or filling its own box when that's null. Places on it are shares of its size, so they mean
 * the same on every screen. With `onTouch` it's a phone's: a finger anywhere in the outer box moves
 * `me`'s cursor, held to the canvas's edge, and lifting it says null. Moving a finger re-renders
 * nothing here.
 */
export function TouchCanvas<S extends { touch: Touch }>({
  ratio,
  children,
  onTouch,
  ...cursors
}: CursorsProps<S> & {
  /** The canvas's width over its height. */
  ratio: number | null;
  /** What's under the cursors. */
  children?: ReactNode;
  onTouch?: (touch: Touch) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const mine = useRef<Touch>(null);
  /** The finger down first; any other is ignored until it lifts. */
  const finger = useRef<number>(null);

  const touch = (at: Touch) => {
    mine.current = at;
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
        {children}
        <Cursors {...cursors} mine={mine} />
      </div>
    </div>
  );
}
