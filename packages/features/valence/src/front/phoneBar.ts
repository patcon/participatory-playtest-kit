import type { Valence } from "../feature.ts";
import { valenceColor } from "../remote/lib/valenceColor.ts";
import type { PhoneRow } from "./phoneSummary.ts";

/** What a phone's bar shows: how far towards −1 or +1 it reaches, in what colour, and whether it shows at all. */
export interface BarLook {
  v: number;
  color: string;
  shown: boolean;
}

/**
 * A phone's bar, given the valence it last showed (`held`). With no valence (a lifted finger) it
 * fades out where it last was, in the idle yellow if the phone is idle, as a lifted finger is; an
 * idle phone with a valence stays, yellow. A phone back at the start screen forgets where it was.
 */
export function barLook(row: PhoneRow, held: Valence): BarLook {
  const idle = row.activity === "idle";
  const v = row.activity === "arrived" ? null : (row.v ?? held);
  return { color: valenceColor(row.v, idle), shown: row.v !== null, v: v ?? 0 };
}
