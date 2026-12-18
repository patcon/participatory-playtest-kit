import { valenceColor } from "../remote/lib/valenceColor.ts";
import type { PhoneRow } from "./phoneSummary.ts";

/** Where a phone's bar heads, whether it shows, and in what colour. */
export interface BarLook {
  /** The valence to move to, or null to stay where it's drawn. */
  to: number | null;
  shown: boolean;
  /** A colour of its own, or null to take the colour of the valence it's drawn at. */
  color: string | null;
}

/**
 * A phone's bar. With no valence (a lifted finger) it fades out where it's drawn, in the idle
 * yellow if the phone is idle, as a lifted finger is; an idle phone with a valence stays, yellow.
 * A phone back at the start screen goes back to 0, hidden.
 */
export function barLook(row: PhoneRow): BarLook {
  const idle = row.activity === "idle";
  return {
    color: idle || row.v === null ? valenceColor(row.v, idle) : null,
    shown: row.v !== null,
    to: row.activity === "arrived" ? 0 : row.v,
  };
}
