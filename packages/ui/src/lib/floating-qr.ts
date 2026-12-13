/** A width and height, in CSS pixels. */
export interface Area {
  width: number;
  height: number;
}

/**
 * Where the QR code sits, as shares of the area it's placed in, so it keeps its place as the window
 * resizes: its top left corner's, of the area's width and height, and its side's, of the area's shorter side.
 */
export interface QrPlacement {
  left: number;
  top: number;
  size: number;
}

/** The QR code's square in pixels, from the area's top left. */
export interface QrBox {
  left: number;
  top: number;
  size: number;
}

/** Smaller than this, a phone across a room can't read it. */
export const MIN_QR_SIZE = 64;

/** How far it's kept from the area's edges, so its resize handle, just off its corner, stays in reach. */
export const QR_EDGE_MARGIN = 24;

/**
 * In the bottom left corner, a third of the shorter side across: clear of the demo shell's phone
 * frame, which starts bottom right. The resize handle, off its bottom right corner, stays in reach.
 */
export const DEFAULT_QR_PLACEMENT: QrPlacement = { left: 0, top: 1, size: 1 / 3 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * `box` kept whole inside `area`, `QR_EDGE_MARGIN` from its edges: no smaller than `MIN_QR_SIZE` (or
 * the room there is, if that's less), no bigger than the room there is.
 */
export function clampBox(box: QrBox, area: Area): QrBox {
  const room = Math.max(0, Math.min(area.width, area.height) - 2 * QR_EDGE_MARGIN);
  const size = clamp(box.size, Math.min(MIN_QR_SIZE, room), room);
  return {
    left: clamp(box.left, QR_EDGE_MARGIN, area.width - size - QR_EDGE_MARGIN),
    size,
    top: clamp(box.top, QR_EDGE_MARGIN, area.height - size - QR_EDGE_MARGIN),
  };
}

/** Where `placement` puts the QR code in `area`, kept inside it. */
export function boxOf(placement: QrPlacement, area: Area): QrBox {
  const side = Math.min(area.width, area.height);
  return clampBox(
    {
      left: placement.left * area.width,
      size: placement.size * side,
      top: placement.top * area.height,
    },
    area,
  );
}

/** `box`'s placement in `area`; an area not yet measured leaves `fallback` as it is. */
export function placementOf(box: QrBox, area: Area, fallback: QrPlacement): QrPlacement {
  const side = Math.min(area.width, area.height);
  if (side <= 0) {
    return fallback;
  }
  const kept = clampBox(box, area);
  return { left: kept.left / area.width, size: kept.size / side, top: kept.top / area.height };
}

/** `placement` moved by `dx` and `dy` pixels in `area`, stopping at its edges. */
export function moved(placement: QrPlacement, dx: number, dy: number, area: Area): QrPlacement {
  const box = boxOf(placement, area);
  return placementOf({ ...box, left: box.left + dx, top: box.top + dy }, area, placement);
}

/** `placement` grown by `delta` pixels (or shrunk, if negative) from its top left corner, kept inside `area`. */
export function resized(placement: QrPlacement, delta: number, area: Area): QrPlacement {
  const box = boxOf(placement, area);
  return placementOf({ ...box, size: box.size + delta }, area, placement);
}

function isShare(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

/** `value` as a placement, if it is one, as read back from storage. */
export function parseQrPlacement(value: unknown): QrPlacement | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { left, top, size }: { left?: unknown; top?: unknown; size?: unknown } = value;
  if (typeof left !== "number" || typeof top !== "number" || typeof size !== "number") {
    return null;
  }
  return isShare(left) && isShare(top) && isShare(size) && size > 0 ? { left, size, top } : null;
}

/** What the page keeps about its QR code for the browser session: whether it's out, on a background, and where. */
export interface FloatingQrState {
  open: boolean;
  background: boolean;
  placement: QrPlacement;
}

export const INITIAL_FLOATING_QR_STATE: FloatingQrState = {
  background: false,
  open: false,
  placement: DEFAULT_QR_PLACEMENT,
};

/** `value` as the QR code's state, if it is one, as read back from storage. */
export function parseFloatingQrState(value: unknown): FloatingQrState | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const {
    open,
    background,
    placement,
  }: { open?: unknown; background?: unknown; placement?: unknown } = value;
  const parsed = parseQrPlacement(placement);
  return typeof open === "boolean" && typeof background === "boolean" && parsed
    ? { background, open, placement: parsed }
    : null;
}

/** What a key does to the QR code: move it, resize it, or put it away. */
export type QrKeyAction = { move: [dx: number, dy: number] } | { resize: number } | "hide";

/** Pixels an arrow key moves the code, or Shift and an arrow key; and that `+` or `-` grows or shrinks it. */
const STEP = 8;
const BIG_STEP = 48;
const SIZE_STEP = 16;

/** What `key` (as a `KeyboardEvent`'s) does to the QR code, if anything: the arrows move it, `+` and `-` resize it, Escape puts it away. */
export function qrKeyAction(key: string, shift: boolean): QrKeyAction | null {
  const step = shift ? BIG_STEP : STEP;
  switch (key) {
    case "ArrowLeft":
      return { move: [-step, 0] };
    case "ArrowRight":
      return { move: [step, 0] };
    case "ArrowUp":
      return { move: [0, -step] };
    case "ArrowDown":
      return { move: [0, step] };
    // `=` is `+` without Shift, on most keyboards.
    case "+":
    case "=":
      return { resize: SIZE_STEP };
    case "-":
      return { resize: -SIZE_STEP };
    case "Escape":
      return "hide";
    default:
      return null;
  }
}
