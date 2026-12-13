import QRCode from "qrcode";

/** A QR code as an SVG path, one unit per module, for a `viewBox` of `0 0 size size`. */
export interface QrPath {
  size: number;
  d: string;
}

/**
 * `text` as a QR code's dark modules, in a path to fill with any colour, `border` modules of quiet
 * zone included in `size`. Filled with the text colour, it inverts with the colour mode.
 */
export function qrPath(text: string, border = 2): QrPath {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  let d = "";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) {
        d += `M${col + border} ${row + border}h1v1h-1z`;
      }
    }
  }
  return { d, size: modules.size + 2 * border };
}
