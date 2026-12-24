import { useEffect, useState } from "react";

/**
 * The whole seconds left of a countdown the room says has `ms` left, counted here from when it said
 * so, as this screen's clock may be off the room's; null while there's none. It stays at 1 until the
 * room says it's over.
 */
export function useCountdown(ms: number | null): number | null {
  const [counted, setCounted] = useState({ ms, left: ms });

  useEffect(() => {
    if (ms === null) {
      return;
    }
    const end = performance.now() + ms;
    const tick = () => setCounted({ ms, left: end - performance.now() });
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [ms]);

  if (ms === null) {
    return null;
  }
  // Until the first tick, what's counted is still the last countdown's.
  const left = counted.ms === ms ? (counted.left ?? ms) : ms;
  return Math.max(1, Math.ceil(left / 1000));
}
