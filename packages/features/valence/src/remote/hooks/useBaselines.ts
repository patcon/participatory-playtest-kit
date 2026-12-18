import { useState } from "react";
import { baselinesOf, NO_BASELINES } from "../lib/baselines.ts";
import type { Baselines } from "../lib/baselines.ts";

const STORAGE_KEY = "valence-remote:baselines";

/** This phone's baselines as last stored, or none if there are none, or storage can't be read. */
function stored(): Baselines {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? NO_BASELINES : baselinesOf(JSON.parse(raw));
  } catch {
    // Unreadable storage (blocked, or not JSON) is the same as nothing stored: start uncalibrated.
    return NO_BASELINES;
  }
}

/** This phone's baselines, kept across reloads, so a phone that reloads mid-event stays calibrated. */
export function useBaselines(): [Baselines, (next: Baselines) => void] {
  const [baselines, setLocal] = useState(stored);
  const setBaselines = (next: Baselines) => {
    setLocal(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Unwritable storage (blocked, or full): kept in memory until the page reloads.
    }
  };
  return [baselines, setBaselines];
}
