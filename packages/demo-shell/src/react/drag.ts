import { useId, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, PointerEvent } from "react";
import { shortcuts, useShortcut } from "@ui-sdk/react/shortcuts";
import { useScopeOffOnUnmount } from "./hooks/effects/useScopeOffOnUnmount.ts";

interface Point {
  x: number;
  y: number;
}

/** Pixels per arrow press; Shift moves further. */
const STEP = 8;
const BIG_STEP = 48;

/**
 * Drag a fixed-position element (`ref`) by a handle that holds no other
 * controls. The position is view state, not shell state. `initial` runs once,
 * on first render. The element stays fully inside the window sideways, and its
 * top 40px stay on screen, so whatever handle sits up there stays reachable.
 *
 * Arrow keys (Shift for bigger steps) move it too, while focus is inside
 * whatever element gets the `keys` props.
 */
export function useDrag(initial: () => Point = () => ({ x: 16, y: 16 })) {
  const [position, setPosition] = useState(initial);
  const ref = useRef<HTMLDivElement>(null);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const style: CSSProperties = { left: position.x, top: position.y };

  const moveTo = (x: number, y: number) => {
    const width = ref.current?.offsetWidth ?? 80;
    setPosition({
      x: clamp(x, window.innerWidth - width),
      y: clamp(y, window.innerHeight - 40),
    });
  };

  const handle = {
    className: "cursor-move touch-none select-none",
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      grab.current = { dx: event.clientX - position.x, dy: event.clientY - position.y };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (grab.current) {
        moveTo(event.clientX - grab.current.dx, event.clientY - grab.current.dy);
      }
    },
    onPointerUp: () => {
      grab.current = null;
    },
  };

  const scope = `drag:${useId()}`;
  useScopeOffOnUnmount(scope);
  const nudge = (dx: number, dy: number) => (event: KeyboardEvent) => {
    const step = event.shiftKey ? BIG_STEP : STEP;
    moveTo(position.x + dx * step, position.y + dy * step);
  };
  const options = { scope, repeat: true, description: "Move" };
  useShortcut("up shift+up", nudge(0, -1), options);
  useShortcut("down shift+down", nudge(0, 1), options);
  useShortcut("left shift+left", nudge(-1, 0), options);
  useShortcut("right shift+right", nudge(1, 0), options);
  const keys = {
    // Only focus on the element's own DOM, not in a popup portalled out of it.
    onFocus: (event: FocusEvent<HTMLElement>) =>
      shortcuts.setScope(scope, event.currentTarget.contains(event.target)),
    onBlur: () => shortcuts.setScope(scope, false),
  };

  return { ref, position, style, handle, keys };
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));
