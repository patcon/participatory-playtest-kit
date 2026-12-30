import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { HOLD_MS, holdStep, REPEAT_MS } from "../../emcee/hold.ts";

/**
 * A button's handlers that have a tap call `onStep` once, and holding it call it again and again,
 * with more seconds the longer it's held, until it's let go, left or `disabled`.
 */
export function useHold(onStep: (seconds: number) => void, disabled: boolean) {
  const [held, setHeld] = useState(false);
  /** Whether this hold has stepped, so the click that ends it isn't one more. */
  const stepped = useRef(false);
  const step = useEffectEvent((heldMs: number) => {
    stepped.current = true;
    onStep(holdStep(heldMs));
  });

  useEffect(() => {
    if (!held || disabled) {
      return;
    }
    const since = performance.now();
    let timer = setTimeout(function again() {
      step(performance.now() - since);
      timer = setTimeout(again, REPEAT_MS);
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [held, disabled]);

  const release = () => setHeld(false);
  return {
    onPointerDown: (event: PointerEvent) => {
      stepped.current = false;
      setHeld(event.button === 0);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: release,
    // A long press on a phone would open a menu, and end the hold.
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onClick: (event: MouseEvent) => {
      // A key's click has no detail, and never ends a hold.
      if (event.detail === 0 || !stepped.current) {
        onStep(holdStep(0));
      }
    },
  };
}
