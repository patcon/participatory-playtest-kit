import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

interface Point {
  x: number;
  y: number;
}

/**
 * Drag a fixed-position element (`ref`) by a handle that holds no other
 * controls. The position is view state, not shell state. `initial` runs once,
 * on first render. The element stays fully inside the window sideways, and its
 * top 40px stay on screen, so whatever handle sits up there stays reachable.
 */
export function useDrag(initial: () => Point = () => ({ x: 16, y: 16 })) {
  const [position, setPosition] = useState(initial);
  const ref = useRef<HTMLDivElement>(null);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const style: CSSProperties = { left: position.x, top: position.y };
  const handle = {
    className: "cursor-move touch-none select-none",
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      grab.current = { dx: event.clientX - position.x, dy: event.clientY - position.y };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (grab.current) {
        const width = ref.current?.offsetWidth ?? 80;
        setPosition({
          x: clamp(event.clientX - grab.current.dx, window.innerWidth - width),
          y: clamp(event.clientY - grab.current.dy, window.innerHeight - 40),
        });
      }
    },
    onPointerUp: () => {
      grab.current = null;
    },
  };
  return { ref, style, handle };
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));
