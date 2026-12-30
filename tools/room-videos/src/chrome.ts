import "@fontsource-variable/inter";
import { PHONE_WIDTH } from "./stage.ts";

export const FONT = '"Inter Variable", sans-serif';
/** The app's colours in its dark theme. */
export const BACKGROUND = "oklch(0.145 0 0)";
export const FOREGROUND = "oklch(0.985 0 0)";
export const MUTED = "oklch(0.269 0 0)";
export const MUTED_FOREGROUND = "oklch(0.708 0 0)";
export const EMERALD = "oklch(0.696 0.17 162.48)";

// A canvas doesn't wait for a font.
await Promise.all([400, 600].map((weight) => document.fonts.load(`${weight} 16px ${FONT}`)));

/** The app's QR code icon, from Lucide, in a box of 24. */
const QR_ICON = new Path2D(
  "M21 16h-3a2 2 0 0 0-2 2v3M21 21v.01M12 7v3a2 2 0 0 1-2 2H7M3 12h.01M12 3h.01M12 16v.01M16 12h1M21 12v.01M12 21v-1",
);
for (const [x, y] of [
  [3, 3],
  [16, 3],
  [3, 16],
]) {
  QR_ICON.roundRect(x, y, 5, 5, 1);
}

/** The app's QR code button, 28 across, from its top left, on `tile`. */
export function drawQrButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  drawTile?: () => void,
) {
  drawTile?.();
  ctx.save();
  ctx.translate(x + 6, y + 6);
  ctx.scale(16 / 24, 16 / 24);
  ctx.strokeStyle = FOREGROUND;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(QR_ICON);
  ctx.restore();
}

/** The dot that says a screen's connected, around its middle. */
export function drawConnected(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, 2 * Math.PI);
  ctx.fillStyle = EMERALD;
  ctx.fill();
}

/** One of the header's frosted tiles, which read on any colour. */
function drawTile(ctx: CanvasRenderingContext2D, [x, y, side, radius]: Array<number>) {
  ctx.beginPath();
  ctx.roundRect(x, y, side, side, radius);
  ctx.fillStyle = "oklch(0.145 0 0 / 0.7)";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - 0.5, y - 0.5, side + 1, side + 1, radius + 0.5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "oklch(1 0 0 / 0.1)";
  ctx.stroke();
}

/** A phone's header over a screen that's all colour: its QR code button and its dot, on their tiles. */
export function drawPhoneHeader(ctx: CanvasRenderingContext2D) {
  drawQrButton(ctx, 8, 10, () => drawTile(ctx, [8, 10, 28, 8]));
  drawTile(ctx, [PHONE_WIDTH - 40, 8, 32, 16]);
  drawConnected(ctx, PHONE_WIDTH - 24, 24);
}
