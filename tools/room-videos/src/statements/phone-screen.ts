import { createElement } from "react";
import { FlipIllustration } from "../../../../packages/features/valence/src/remote/components/FlipIllustration.tsx";
import { DETECTION_NAMES } from "../../../../packages/features/valence/src/remote/lib/instructions.ts";
import { valenceColor } from "../../../../packages/features/valence/src/remote/lib/valenceColor.ts";
import { FONT, FOREGROUND, MUTED_FOREGROUND, drawPhoneHeader, drawTile } from "../chrome.ts";
import { PHONE_HEIGHT, PHONE_WIDTH } from "../stage.ts";
import { drawStart } from "../start-screen.ts";
import { pictureOf } from "./icons.ts";

const flip = createElement(FlipIllustration, { label: "" });
const [startPicture, picture] = await Promise.all([
  pictureOf(flip, MUTED_FOREGROUND),
  pictureOf(flip, "rgb(255 255 255 / 0.45)"),
]);

const PICTURE = 160;
const BAR = 4;
/** The button in the header that picks how the phone's read, as wide as the longest of its names makes it. */
const DETECTION = { x: PHONE_WIDTH - 112, y: 10, width: 64, height: 28, radius: 8 };

function drawDetection(ctx: CanvasRenderingContext2D) {
  drawTile(ctx, DETECTION);
  ctx.font = `500 12.8px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const { x, y, width, height } = DETECTION;
  ctx.fillText(DETECTION_NAMES.flip.label, x + width / 2, y + height / 2 + 0.5);
}

/** The screen a phone opens on. */
export function drawRemoteStart(ctx: CanvasRenderingContext2D, pressed: boolean) {
  const instruction = {
    size: 128,
    draw: (x: number, y: number) => startPicture(ctx, x, y, 128),
  };
  const start = { label: "Tap to start", width: 96 };
  drawStart(ctx, { title: "Valence remote", instruction, start }, pressed);
  drawDetection(ctx);
}

/** The participant's screen once it's started: all in its valence's colour, with a thin bar for it along the bottom. */
export function drawRemote(ctx: CanvasRenderingContext2D, valence: number) {
  ctx.fillStyle = valenceColor(valence);
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  picture(ctx, (PHONE_WIDTH - PICTURE) / 2, (PHONE_HEIGHT - PICTURE) / 2, PICTURE);
  ctx.fillStyle = "rgb(255 255 255 / 0.25)";
  ctx.fillRect(0, PHONE_HEIGHT - BAR, PHONE_WIDTH, BAR);
  ctx.fillStyle = "rgb(255 255 255 / 0.9)";
  ctx.fillRect(0, PHONE_HEIGHT - BAR, (PHONE_WIDTH * (valence + 1)) / 2, BAR);
  drawPhoneHeader(ctx);
  drawDetection(ctx);
}
