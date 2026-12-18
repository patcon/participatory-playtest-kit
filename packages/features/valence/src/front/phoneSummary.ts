import type { Valence } from "../feature.ts";

/** One phone, by its participant's pid, and the valence it's sending now. */
export interface PhoneRow {
  id: string;
  v: Valence;
}

/** The room at a glance: how many phones, and their mean valence. */
export interface PhoneSummary {
  phones: number;
  /** Of the phones with a valence now, or null when none has one. */
  mean: number | null;
}

/** Counts the phones and averages the valences they're sending now. */
export function phoneSummary(phones: ReadonlyArray<PhoneRow>): PhoneSummary {
  const values = phones.flatMap((row) => (row.v === null ? [] : [row.v]));
  return {
    mean: values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length,
    phones: phones.length,
  };
}
