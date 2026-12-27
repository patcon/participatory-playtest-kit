import { useEffect, useEffectEvent, useState } from "react";
import { bindHold } from "@ui-sdk/core";
import { pokes } from "../../lib/poke.ts";

/**
 * Whether `el` is being poked: from a press, a finger's, a mouse's or a key's, until it's let go. Calls `onPoke` as that changes, and ends the poke if `el` goes.
 */
export function usePoke(el: HTMLElement | null, onPoke: (poking: boolean) => void): boolean {
  const [poking, setPoking] = useState(false);
  const say = useEffectEvent((next: boolean) => {
    setPoking(next);
    onPoke(next);
  });
  useEffect(() => {
    if (!el) {
      return;
    }
    const poke = pokes((next) => say(next));
    // Held from the first moment, and however far a thumb drifts.
    const unbind = bindHold(el, {
      delay: 0,
      tolerance: Infinity,
      onPress: () => poke.press(),
      onEnd: () => poke.release(),
    });
    /** A screen reader clicks without a press. */
    const onClick = (event: MouseEvent) => {
      if (event.detail === 0) {
        poke.press();
        poke.release();
      }
    };
    /** Else a phone takes a hold for a long press of its own, and buzzes. The press still comes, as a pointer's. */
    const onTouchStart = (event: TouchEvent) => event.preventDefault();
    el.addEventListener("click", onClick);
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    return () => {
      unbind();
      el.removeEventListener("click", onClick);
      el.removeEventListener("touchstart", onTouchStart);
      poke.stop();
    };
  }, [el]);
  return poking;
}
