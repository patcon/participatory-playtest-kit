import { useRef } from "react";
import type { PointerEvent } from "react";

interface PointerDrag<T> {
  /** What the drag starts from, taken as the pointer goes down, such as the element's placement then. */
  start: () => T;
  /** Where the drag has got to: what it started from, and how far the pointer has moved since, in pixels. */
  drag: (from: T, dx: number, dy: number) => void;
  /** The drag is over: let go, or cut short, such as by the browser taking the touch. */
  end?: (released: boolean) => void;
}

/**
 * Pointer handlers for an element to drag. Measured from where the drag started, not step by step,
 * so a pointer that goes past an edge and comes back finds the element where it left it. The element
 * keeps the pointer while it's down, so a fast drag doesn't lose it; give it `touch-none`, so a
 * touch drags rather than scrolls. A drag whose release never arrives (let go outside the window, say)
 * ends at the next move with no button down, rather than going on following the pointer.
 */
export function usePointerDrag<T>({ start, drag, end }: PointerDrag<T>) {
  const origin = useRef<{ x: number; y: number; from: T } | null>(null);
  const finish = (released: boolean) => {
    if (origin.current) {
      origin.current = null;
      end?.(released);
    }
  };
  return {
    onLostPointerCapture: () => finish(false),
    onPointerCancel: () => finish(false),
    onPointerDown: (event: PointerEvent<Element>) => {
      if (event.button !== 0) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      origin.current = { from: start(), x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event: PointerEvent<Element>) => {
      if (!origin.current) {
        return;
      }
      if (event.buttons === 0) {
        finish(false);
        return;
      }
      drag(origin.current.from, event.clientX - origin.current.x, event.clientY - origin.current.y);
    },
    onPointerUp: () => finish(true),
  };
}
