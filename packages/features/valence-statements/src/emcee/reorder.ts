/** Where a row sits in its list as a drag starts, in px. */
export interface Box {
  top: number;
  height: number;
}

/** How far row `from` may be dragged for `dy`, kept inside the list. */
export function clampDrag(boxes: ReadonlyArray<Box>, from: number, dy: number): number {
  const last = boxes.at(-1);
  const row = boxes[from];
  if (!row || !last) {
    return 0;
  }
  const [up, down] = [boxes[0].top - row.top, last.top + last.height - row.top - row.height];
  return Math.min(down, Math.max(up, dy));
}

/**
 * The place row `from` has reached, dragged `dy`: past each row whose middle its leading edge has
 * crossed, so rows of any height trade places.
 */
export function placeOf(boxes: ReadonlyArray<Box>, from: number, dy: number): number {
  const row = boxes[from];
  if (!row) {
    return from;
  }
  const edge = row.top + dy + (dy > 0 ? row.height : 0);
  return boxes.filter((box, i) => i !== from && box.top + box.height / 2 < edge).length;
}

/** How far row `i` steps aside while row `from`, `span` tall with its gap, is held at place `to`. */
export function asideOf(i: number, from: number, to: number, span: number): number {
  if (i > from && i <= to) {
    return -span;
  }
  return i < from && i >= to ? span : 0;
}
