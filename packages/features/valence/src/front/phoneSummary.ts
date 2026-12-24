import type { Activity, Valence } from "../feature.ts";

/** One phone, by its participant's pid: the valence it's sending now, and what its holder is doing. */
export interface PhoneRow {
  id: string;
  v: Valence;
  /** Null until the phone says. */
  activity: Activity | null;
}

/** A phone's row from what it last sent on each channel, either of which it may not have sent yet. */
export function phoneRow(
  id: string,
  v: Valence | undefined,
  activity: Activity | undefined,
): PhoneRow {
  // A phone back at the start screen has no valence, whatever it last sent.
  return { activity: activity ?? null, id, v: activity === "arrived" ? null : (v ?? null) };
}

/**
 * Every phone that has sent anything, from everyone's latest on each channel, in the order they
 * were first heard from (a phone says its activity first).
 */
export function phoneRows(
  valences: ReadonlyMap<string, Valence>,
  activities: ReadonlyMap<string, Activity>,
): Array<PhoneRow> {
  return [...new Set([...activities.keys(), ...valences.keys()])].map((id) =>
    phoneRow(id, valences.get(id), activities.get(id)),
  );
}

/** The room at a glance: how many phones, how many of them idle, and their mean valence. */
export interface PhoneSummary {
  phones: number;
  idle: number;
  /** Of the phones with a valence now, or null when none has one. */
  mean: number | null;
}

/** Counts the phones and the idle ones, and averages the valences they're sending now. */
export function phoneSummary(phones: ReadonlyArray<PhoneRow>): PhoneSummary {
  const values = phones.flatMap((row) => (row.v === null ? [] : [row.v]));
  return {
    idle: phones.filter((row) => row.activity === "idle").length,
    mean: values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length,
    phones: phones.length,
  };
}
