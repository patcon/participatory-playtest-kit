import { PHONE_HEIGHT, PHONE_WIDTH } from "../stage.ts";
import { drawThumb, drawWords } from "./canvas.ts";
import type { Point } from "./story.ts";

/** A phone's own thumb, larger than the front has it. */
const THUMB = 20;
const HEADER = 48;

/** The participant's screen, in the app's dark theme: the canvas, with only their own thumb on it. */
export function drawPhoneCanvas(ctx: CanvasRenderingContext2D, thumb: Point | null) {
  ctx.fillStyle = "#0c0c0f";
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  drawWords(ctx, { width: PHONE_WIDTH, height: PHONE_HEIGHT, size: 18, top: HEADER, mine: thumb });

  // The dot that says it's connected.
  ctx.beginPath();
  ctx.arc(PHONE_WIDTH - 24, 24, 5, 0, 2 * Math.PI);
  ctx.fillStyle = "#10b981";
  ctx.fill();

  if (thumb) {
    drawThumb(ctx, thumb.x * PHONE_WIDTH, thumb.y * PHONE_HEIGHT, THUMB);
  }
}
