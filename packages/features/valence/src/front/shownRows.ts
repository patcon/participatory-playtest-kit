import type { PhoneRow } from "./phoneSummary.ts";

/**
 * A phone's bar on the front: there from the start, arriving (it grows in), or leaving (it shrinks
 * away, still drawn at its last row, until it's dropped).
 */
export interface ShownRow {
  row: PhoneRow;
  status: "here" | "arriving" | "leaving";
}

/** The bars to show when the screen opens: every phone already there, without growing in. */
export function firstShown(phones: ReadonlyArray<PhoneRow>): Array<ShownRow> {
  return phones.map((row) => ({ row, status: "here" }));
}

/**
 * The bars to show for `phones`, from those shown before: each keeps its place, with its new row,
 * and a phone that's gone stays, leaving, at its last row. A phone back while its bar is leaving is
 * here again in place. New phones arrive at the end.
 */
export function nextShown(
  shown: ReadonlyArray<ShownRow>,
  phones: ReadonlyArray<PhoneRow>,
): Array<ShownRow> {
  const now = new Map(phones.map((row) => [row.id, row]));
  const kept = shown.flatMap((before): Array<ShownRow> => {
    const row = now.get(before.row.id);
    if (row) {
      return [{ row, status: before.status === "leaving" ? "here" : before.status }];
    }
    return [{ row: before.row, status: "leaving" }];
  });
  const old = new Set(shown.map((before) => before.row.id));
  return [
    ...kept,
    ...phones.flatMap((row): Array<ShownRow> =>
      old.has(row.id) ? [] : [{ row, status: "arriving" }],
    ),
  ];
}

/** The bars without the leaving one `id`, once it has shrunk away; a bar that's back stays. */
export function dropLeft(shown: ReadonlyArray<ShownRow>, id: string): Array<ShownRow> {
  return shown.filter((bar) => bar.row.id !== id || bar.status !== "leaving");
}
