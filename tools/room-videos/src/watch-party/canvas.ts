import "@fontsource-variable/inter";
import type { Scene } from "../../../../packages/touch-canvas/src/canvas/painter.ts";
import { createPainter } from "../../../../packages/touch-canvas/src/canvas/painter.ts";
import type { Corner } from "../../../../packages/features/valence-canvas/src/geometry.ts";
import { AXIS_LABEL_PRESETS } from "../../../../packages/features/valence/src/remote/lib/axisLabels.ts";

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

/** The words the emcee has picked for the corners. */
const WORDS = AXIS_LABEL_PRESETS["attracted-repelled"];

const layer = document.createElement("canvas");

interface CanvasScene extends Pick<Scene, "width" | "height" | "touches" | "mine" | "colors"> {
  /** How far down the top corner's word starts: clear of a phone's header. */
  top: number;
  /** The corner whose word stands out, for a phone's own finger. */
  word?: Corner | null;
}

/** The words in the canvas's corners, 16px in lines of 24, as `CornerCanvas` places them. */
function drawWords(ctx: CanvasRenderingContext2D, { width, height, top, word }: CanvasScene) {
  const draw = (corner: Corner, align: "left" | "right", y: number) => {
    ctx.save();
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = FOREGROUND;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = WORDS[corner].toUpperCase();
    const half = ctx.measureText(text).width / 2;
    ctx.translate(align === "left" ? width * 0.05 + half : width * 0.95 - half, y);
    ctx.globalAlpha *= word === corner ? 1 : word ? 0.4 : 0.8;
    if (word === corner) {
      ctx.scale(1.1, 1.1);
    }
    ctx.fillText(text, 0, 1);
    ctx.restore();
  };
  draw("positive", "right", top + 12);
  draw("negative", "left", height * 0.95 - 12);
  draw("neutral", "right", height * 0.95 - 12);
}

/**
 * The app's canvas, from the top left of what's being drawn on: its words, and over them its own painter's
 * tint and cursors, with avatars off and cursors not coloured by valence.
 */
export function drawCanvas(ctx: CanvasRenderingContext2D, scene: CanvasScene) {
  drawWords(ctx, scene);
  // The painter clears what it draws on, so it has a layer of its own.
  const scale = ctx.getTransform().a;
  layer.width = Math.ceil(scene.width * scale);
  layer.height = Math.ceil(scene.height * scale);
  const over = layer.getContext("2d")!;
  over.setTransform(scale, 0, 0, scale, 0, 0);
  createPainter()(over, 0, { ...scene, avatars: null, sizePercent: 100, grey: true });
  ctx.drawImage(layer, 0, 0, layer.width / scale, layer.height / scale);
}
