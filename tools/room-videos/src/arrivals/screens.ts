import { DEFAULT_QR_PLACEMENT, boxOf } from "@workspace/ui/lib/floating-qr";
import type { Area } from "@workspace/ui/lib/floating-qr";
import { cssColor } from "../../../../packages/features/arrivals/src/participant/visualLook.ts";
import {
  BACKGROUND,
  FONT,
  FOREGROUND,
  MUTED_FOREGROUND,
  drawConnected,
  drawPhoneHeader,
  drawQrButton,
} from "../chrome.ts";
import { FRONT_SCALE, PHONE_HEIGHT, PHONE_WIDTH, STAGE } from "../stage.ts";
import { JOINING, THRESHOLD } from "./story.ts";
import type { Canvas } from "./story.ts";

const PHONE = { width: PHONE_WIDTH, height: PHONE_HEIGHT };
/** Where the app opens it: floating in the bottom left corner. */
const CODE = boxOf(DEFAULT_QR_PLACEMENT, STAGE);

const clamp = (least: number, size: number, most: number) => Math.min(most, Math.max(least, size));

/** The count over the threshold, on the room's colour, as large as the app has it on a screen this wide. */
function drawCanvas(
  ctx: CanvasRenderingContext2D,
  { width, height }: Area,
  { count, background, ink, flash }: Canvas,
) {
  ctx.fillStyle = cssColor(background);
  ctx.fillRect(0, 0, width, height);
  if (flash > 0) {
    ctx.fillStyle = `rgb(255 255 255 / ${flash})`;
    ctx.fillRect(0, 0, width, height);
  }
  const big = clamp(48, width * 0.2, 160);
  const small = clamp(16, width * 0.05, 40);
  const [gap, line] = [small * 0.4, small * 1.5];
  const top = (height - big - gap - line) / 2;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = cssColor(ink);
  ctx.font = `700 ${big}px ${FONT}`;
  ctx.letterSpacing = `${-0.05 * big}px`;
  ctx.fillText(String(count), width / 2, top + big / 2);
  ctx.letterSpacing = "0px";
  ctx.font = `400 ${small}px ${FONT}`;
  ctx.globalAlpha *= 0.5;
  ctx.fillText(`/ ${THRESHOLD}`, width / 2, top + big + gap + line / 2);
  ctx.restore();
}

/** The front's screen: the same count and colour as the phones', under its header, with a code to join by. */
export function drawFront(ctx: CanvasRenderingContext2D, canvas: Canvas, code: number) {
  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  drawCanvas(ctx, STAGE, canvas);
  drawQrButton(ctx, 8, 10, () => {
    ctx.beginPath();
    ctx.roundRect(8, 10, 28, 28, 8);
    ctx.fillStyle = "rgb(0 0 0 / 0.5)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgb(255 255 255 / 0.25)";
    ctx.stroke();
  });
  drawConnected(ctx, STAGE.width - 24, 24);
  JOINING.drawCode(ctx, CODE, code);
  ctx.restore();
}

/** The start screen's instruction, as it wraps on a phone. */
const INSTRUCTION = [
  "Turn your sound up. Your screen will",
  "brighten, and the sound swell, as the",
  "room fills.",
];
const BUTTON = { width: 128, height: 36 };
const GAP = 24;

/** The screen a phone opens on, in the app's dark theme, with its button held down or not. */
export function drawStart(ctx: CanvasRenderingContext2D, pressed: boolean) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const middle = PHONE_WIDTH / 2;
  let y = (PHONE_HEIGHT - 32 - INSTRUCTION.length * 24 - BUTTON.height - 2 * GAP) / 2;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.fillText("Arrivals Demo", middle, y + 16);
  y += 32 + GAP;
  ctx.font = `400 16px ${FONT}`;
  ctx.fillStyle = MUTED_FOREGROUND;
  for (const line of INSTRUCTION) {
    ctx.fillText(line, middle, y + 12);
    y += 24;
  }
  y += GAP + (pressed ? 1 : 0);
  ctx.beginPath();
  ctx.roundRect(middle - BUTTON.width / 2, y, BUTTON.width, BUTTON.height, 10);
  ctx.fillStyle = pressed ? "oklch(0.75 0 0)" : "oklch(0.922 0 0)";
  ctx.fill();
  ctx.font = `500 14px ${FONT}`;
  ctx.fillStyle = "oklch(0.205 0 0)";
  ctx.fillText("Ready for Demo", middle, y + BUTTON.height / 2 + 0.5);
  drawPhoneHeader(ctx);
}

/** A phone's screen once it's started. */
export function drawPhone(ctx: CanvasRenderingContext2D, canvas: Canvas) {
  drawCanvas(ctx, PHONE, canvas);
  drawPhoneHeader(ctx);
}
