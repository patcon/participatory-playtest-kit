import { useEffect, useMemo, useState } from "react";
import type { PointerEvent } from "react";
import { offStage } from "../../front/perspective.ts";
import { spaced } from "../../front/spaced.ts";
import type { Pointer } from "../../scrub.ts";

/** The least time between two samples: a little under the room's 50 ms batches, so none goes out stale. */
const SEND_MS = 30;

/** Where the pointer is on the map, from where it is on the stage, whose handler this is. */
function pointerOf({ currentTarget, clientX, clientY }: PointerEvent<Element>): Pointer {
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  return offStage({ x: (clientX - left) / width, y: (clientY - top) / height });
}

/**
 * This screen's circle over the map while `active`, and the handlers for the stage it's moved on: a
 * mouse hovers, and a finger or a pen drags. Give the stage `touch-none`, so a drag doesn't scroll.
 * `send` gets each move, spaced out, and null as the circle goes: the pointer leaves the stage or the
 * floor, a finger lifts, or it's no longer active. It must be the same function every render.
 */
export function useScrubPointer(active: boolean, send: (pointer: Pointer) => void) {
  const [pointer, setPointer] = useState<Pointer>(null);
  const move = useMemo(() => {
    const sendSpaced = spaced(SEND_MS, send);
    return (next: Pointer) => {
      setPointer(next);
      sendSpaced(next);
    };
  }, [send]);

  useEffect(() => {
    if (!active) {
      return;
    }
    return () => move(null);
  }, [active, move]);

  /** A lifted finger is gone, but a mouse whose button is let go still hovers. */
  const lift = (event: PointerEvent<Element>) => {
    if (event.isPrimary && event.pointerType !== "mouse") {
      move(null);
    }
  };
  const gone = (event: PointerEvent<Element>) => {
    if (event.isPrimary) {
      move(null);
    }
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<Element>) => {
      if (event.isPrimary) {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(pointerOf(event));
      }
    },
    onPointerMove: (event: PointerEvent<Element>) => {
      if (event.isPrimary && (event.pointerType === "mouse" || event.buttons !== 0)) {
        move(pointerOf(event));
      }
    },
    onPointerUp: lift,
    onPointerCancel: gone,
    onPointerLeave: gone,
  };
  return { pointer: active ? pointer : null, handlers: active ? handlers : undefined };
}
