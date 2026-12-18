/** A colour, each channel 0–255. */
export type RGB = readonly [number, number, number];

/** A participant the visualiser draws. */
export interface Cursor {
  /** Its row in the `Traces` ring, and how edges, focus and highlights name it. */
  id: string;
  /** Its place in the chord geometries, 0 first; a changed slot jumps there. */
  slot: number;
  /** Same group coheres in the particle geometry, without an affinity. */
  group: number;
  /** Its own colour, for elements coloured by cursor; without one they're coloured by valence. */
  color?: RGB;
}

/** Frames a cursor takes to grow in, or to shrink away. */
export const GROW_FRAMES = 30;

/** A cursor as drawn: arriving, there, or leaving where it was. */
export interface ShownCursor {
  cursor: Cursor;
  /** How many slots the chord geometries lay out, as of when it was last among the cursors. */
  slots: number;
  /** 0 to 1 as it grows in. */
  arrival: number;
  /** 0 to 1 as it shrinks away, or null while it's among the cursors. */
  depart: number | null;
  /** Its last valence with a reading, which it holds through a gap. */
  held: number;
  /** 1 while it has a reading, fading to 0 through a gap. */
  seen: number;
}

/** How far a cursor has grown: its chord's valence is scaled by this. */
export function growth({ arrival, depart }: ShownCursor): number {
  return depart === null ? arrival * arrival : 1 - depart * depart;
}

/**
 * The cursors to draw, given those drawn last frame and the caller's now: the caller's in their order, then those
 * leaving. One that's new starts growing in; one that's gone starts shrinking away in the slot it had, and one back
 * while it's leaving grows in again from as far as it had shrunk. Advances every one by a frame.
 */
export function reconcile(
  shown: ReadonlyArray<ShownCursor>,
  cursors: ReadonlyArray<Cursor>,
): Array<ShownCursor> {
  const slots = cursors.reduce((most, c) => Math.max(most, c.slot + 1), cursors.length);
  const before = new Map(shown.map((s) => [s.cursor.id, s]));
  const live = cursors.map((cursor): ShownCursor => {
    const s = before.get(cursor.id);
    if (!s) {
      return { cursor, slots, arrival: 1 / GROW_FRAMES, depart: null, held: 0, seen: 0 };
    }
    const arrival = s.depart === null ? s.arrival : Math.sqrt(growth(s));
    return { ...s, cursor, slots, arrival: Math.min(1, arrival + 1 / GROW_FRAMES), depart: null };
  });
  const ids = new Set(cursors.map((c) => c.id));
  const leaving = shown.flatMap((s): Array<ShownCursor> => {
    if (ids.has(s.cursor.id)) {
      return [];
    }
    const depart = (s.depart ?? Math.sqrt(1 - growth(s))) + 1 / GROW_FRAMES;
    return depart >= 1 ? [] : [{ ...s, depart }];
  });
  return [...live, ...leaving];
}
