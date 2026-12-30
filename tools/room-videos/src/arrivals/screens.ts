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
export function drawFront(
  ctx: CanvasRenderingContext2D,
  canvas: Canvas,
  { code, activity }: { code: number; activity: number },
) {
  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  drawScreen(ctx, STAGE, canvas, activity);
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

/** Draws `words` in lines of 24 round `middle`, as wide as they fit, down from `y`, and returns where they end. */
function drawParagraph(
  ctx: CanvasRenderingContext2D,
  words: string,
  { middle, y, width }: { middle: number; y: number; width: number },
): number {
  ctx.font = `400 16px ${FONT}`;
  ctx.fillStyle = MUTED_FOREGROUND;
  const lines = linesOf(ctx, words, width);
  for (const [i, line] of lines.entries()) {
    ctx.fillText(line, middle, y + i * 24 + 12);
  }
  return y + lines.length * 24;
}

/** `words` in lines no wider than `width`, in the font that's set. */
function linesOf(ctx: CanvasRenderingContext2D, words: string, width: number): Array<string> {
  const lines = [""];
  for (const word of words.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (ctx.measureText(longer).width > width) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = longer;
    }
  }
  return lines;
}

const ACTIVITY = "Everyone’s here. This is where the activity the room gathered for would begin.";
/** The card's height without its paragraph: its padding, its two titles, and the gaps between. */
const CARD_REST = 2 * 24 + 16 + 32 + 2 * 12;

/** The app's placeholder for the activity, `showing` from 0 to 1, over a screen. */
function drawActivity(ctx: CanvasRenderingContext2D, { width, height }: Area, showing: number) {
  ctx.save();
  ctx.globalAlpha *= showing;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  const card = Math.min(384, width - 48);
  const inside = card - 50;
  ctx.font = `400 16px ${FONT}`;
  const tall = CARD_REST + 2 + linesOf(ctx, ACTIVITY, inside).length * 24;
  const [middle, top] = [width / 2, (height - tall) / 2];
  ctx.beginPath();
  ctx.roundRect(middle - card / 2, top, card, tall, 10);
  ctx.fillStyle = "oklch(0.205 0 0)";
  ctx.fill();
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "oklch(1 0 0 / 0.2)";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 12px ${FONT}`;
  ctx.letterSpacing = "0.3px";
  ctx.fillStyle = MUTED_FOREGROUND;
  ctx.fillText("PLACEHOLDER", middle, top + 25 + 8);
  ctx.letterSpacing = "0px";
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.fillText("Activity", middle, top + 25 + 16 + 12 + 16);
  drawParagraph(ctx, ACTIVITY, { middle, y: top + 25 + 16 + 12 + 32 + 12, width: inside });
  ctx.restore();
}

const INSTRUCTION =
  "Turn your sound up. Your screen will brighten, and the sound swell, as the room fills.";
const BUTTON = { width: 128, height: 36 };
const GAP = 24;

/** The screen a phone opens on, in the app's dark theme, with its button held down or not. */
export function drawStart(ctx: CanvasRenderingContext2D, pressed: boolean) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const middle = PHONE_WIDTH / 2;
  const width = PHONE_WIDTH - 64;
  ctx.font = `400 16px ${FONT}`;
  const paragraph = linesOf(ctx, INSTRUCTION, width).length * 24;
  let y = (PHONE_HEIGHT - 32 - paragraph - BUTTON.height - 2 * GAP) / 2;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.fillText("Arrivals Demo", middle, y + 16);
  y = drawParagraph(ctx, INSTRUCTION, { middle, y: y + 32 + GAP, width });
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

/** What a screen past its start shows under its header: the count, then the activity. */
function drawScreen(ctx: CanvasRenderingContext2D, area: Area, canvas: Canvas, activity: number) {
  drawCanvas(ctx, area, canvas);
  if (activity > 0) {
    drawActivity(ctx, area, activity);
  }
}

/** A phone's screen once it's started. */
export function drawPhone(ctx: CanvasRenderingContext2D, canvas: Canvas, activity: number) {
  drawScreen(ctx, PHONE, canvas, activity);
  drawPhoneHeader(ctx);
}
