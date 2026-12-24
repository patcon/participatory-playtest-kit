import { useEffect, useEffectEvent } from "react";
import { bindHold } from "@ui-sdk/core";

/**
 * Calls `onHold` once a press on `el` has lasted half a second: a mouse's, a finger's, a pen's, or
 * Space or Enter while it has focus. A shorter press clicks as usual, and a held one doesn't click.
 */
export function useHold(el: HTMLElement | null, onHold: () => void) {
  const hold = useEffectEvent(onHold);
  useEffect(() => {
    if (!el) {
      return;
    }
    let held = false;
    const unbind = bindHold(el, {
      onPress: () => {
        held = false;
      },
      onHold: () => {
        held = true;
        hold();
      },
    });
    // `bindHold` swallows a held press's click, but if `onHold` moves focus, as opening a menu does,
    // it stops before a touch's click arrives. A click with no pointer (detail 0) is never the hold's.
    const onClick = (event: MouseEvent) => {
      if (held && event.detail > 0) {
        held = false;
        event.preventDefault();
        event.stopPropagation();
      }
    };
    el.addEventListener("click", onClick);
    return () => {
      unbind();
      el.removeEventListener("click", onClick);
    };
  }, [el]);
}
