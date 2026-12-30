import { wordFor } from "../../../../packages/features/valence-canvas/src/geometry.ts";
import { LEVELS } from "../../../../packages/features/valence-watch-party/src/feature.ts";
import { valenceColor } from "../../../../packages/features/valence/src/remote/lib/valenceColor.ts";
import { PHONE_HEIGHT, PHONE_WIDTH } from "../stage.ts";
import { BACKGROUND, drawCanvas, drawConnected, drawQrButton } from "./canvas.ts";
import type { Finger } from "./story.ts";

const HEADER = 48;
const NO_ONE = new Map<string, null>();
const PID = "me";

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

/** The participant's screen, in the app's dark theme: the canvas with only their own finger on it, tinted by its valence. */
export function drawPhoneCanvas(ctx: CanvasRenderingContext2D, finger: Finger | null) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  drawCanvas(ctx, {
    width: PHONE_WIDTH,
    height: PHONE_HEIGHT,
    top: HEADER,
    touches: NO_ONE,
    mine: { pid: PID, touch: finger && finger.at },
    colors: finger ? new Map([[PID, valenceColor(finger.drawn)]]) : undefined,
    word: finger && wordFor(finger.at, finger.valence, LEVELS),
  });
  drawQrButton(ctx, 8, 10, () => drawTile(ctx, [8, 10, 28, 8]));
  drawTile(ctx, [PHONE_WIDTH - 40, 8, 32, 16]);
  drawConnected(ctx, PHONE_WIDTH - 24, 24);
}
