import type { Scene } from "../../../../packages/touch-canvas/src/canvas/painter.ts";
import { createPainter } from "../../../../packages/touch-canvas/src/canvas/painter.ts";
import type { Corner } from "../../../../packages/features/valence-canvas/src/geometry.ts";
import { AXIS_LABEL_PRESETS } from "../../../../packages/features/valence/src/remote/lib/axisLabels.ts";
import { FONT, FOREGROUND } from "../chrome.ts";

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
