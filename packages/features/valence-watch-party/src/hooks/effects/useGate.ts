import { useEffect, useState } from "react";
import { CLOSED, GRACE_MS, stepGate } from "../../gate.ts";
import type { Gate } from "../../gate.ts";

/** Whether touch has the video playing, by whether enough are touching now. */
export function useGate(enough: boolean): Gate {
  const [gate, setGate] = useState(CLOSED);

  useEffect(() => {
    const step = (now: number) => setGate((last) => stepGate(last, enough, now));
    const now = performance.now();
    step(now);
    const timer = setTimeout(() => step(now + GRACE_MS), GRACE_MS);
    return () => clearTimeout(timer);
  }, [enough]);

  return gate;
}
