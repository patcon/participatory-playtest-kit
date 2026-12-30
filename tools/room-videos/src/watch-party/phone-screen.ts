import { wordFor } from "../../../../packages/features/valence-canvas/src/geometry.ts";
import { LEVELS } from "../../../../packages/features/valence-watch-party/src/feature.ts";
import { valenceColor } from "../../../../packages/features/valence/src/remote/lib/valenceColor.ts";
import { BACKGROUND, drawPhoneHeader } from "../chrome.ts";
import { PHONE_HEIGHT, PHONE_WIDTH } from "../stage.ts";
import { drawCanvas } from "./canvas.ts";
import type { Finger } from "./story.ts";

const HEADER = 48;
const NO_ONE = new Map<string, null>();
const PID = "me";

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
  drawPhoneHeader(ctx);
}
