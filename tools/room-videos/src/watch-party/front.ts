import { boxOf } from "@workspace/ui/lib/floating-qr";
import { neededTouches } from "../../../../packages/features/valence-watch-party/src/gate.ts";
import { clock } from "../../../../packages/features/valence-watch-party/src/wording.ts";
import {
  BACKGROUND,
  EMERALD,
  FONT,
  FOREGROUND,
  MUTED,
  MUTED_FOREGROUND,
  drawConnected,
  drawQrButton,
} from "../chrome.ts";
import { FRONT_HEIGHT, FRONT_SCALE, FRONT_WIDTH, STAGE } from "../stage.ts";
import { drawCanvas } from "./canvas.ts";
import { VIDEO, drawnStill, stillAt } from "./footage.ts";
import { JOINING, THRESHOLD_PERCENT } from "./story.ts";
import type { Moment } from "./story.ts";

const HEADER = 48;
const PLAYHEAD = 40;
const METER = 8;
const HEIGHT = STAGE.height - HEADER;
/** From the playhead's edges to its times, and between them and its line. */
const GAP = 12;

/** Where the app opens it: on the canvas's side. */
const qr = boxOf({ left: 1, top: 0.64, size: 1 / 4 }, { width: STAGE.width, height: HEIGHT });
const CODE = { ...qr, top: qr.top + HEADER };

function drawHeader(ctx: CanvasRenderingContext2D, code: number) {
  drawQrButton(ctx, 8, 10, () => {
    ctx.save();
    ctx.globalAlpha = code;
    ctx.beginPath();
    ctx.roundRect(8, 10, 28, 28, 8);
    ctx.fillStyle = MUTED;
    ctx.fill();
    ctx.restore();
  });
  ctx.fillStyle = FOREGROUND;
  ctx.font = `600 16px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Between its button and its dot, which aren't as wide as each other.
  ctx.fillText(VIDEO.title, 478, HEADER / 2 + 0.5);
  drawConnected(ctx, STAGE.width - 24, HEADER / 2);
}

/** The video in its box, as large as fits. */
function drawVideo(ctx: CanvasRenderingContext2D, at: number, width: number) {
  const height = HEIGHT - PLAYHEAD;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, HEADER, width, height);
  const still = drawnStill(stillAt(at));
  if (still) {
    const scale = Math.min(width / still.width, height / still.height);
    const [w, h] = [still.width * scale, still.height * scale];
    ctx.drawImage(still, (width - w) / 2, HEADER + (height - h) / 2, w, h);
  }
}

/** The line under the video: its time, how far through it is, and its length. */
function drawPlayhead(ctx: CanvasRenderingContext2D, at: number, width: number) {
  const y = STAGE.height - PLAYHEAD / 2;
  const [now, end] = [clock(Math.floor(at)), clock(Math.floor(VIDEO.seconds))];
  ctx.font = `400 12px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = MUTED_FOREGROUND;
  ctx.textAlign = "left";
  ctx.fillText(now, GAP, y + 0.5);
  ctx.textAlign = "right";
  ctx.fillText(end, width - GAP, y + 0.5);
  // Digits as wide as each other, as the app has them, so the line keeps still.
  const wide = (text: string) => ctx.measureText(text.replaceAll(/\d/g, "0")).width;
  const [left, right] = [2 * GAP + wide(now), width - 2 * GAP - wide(end)];
  const bar = (to: number, colour: string) => {
    ctx.beginPath();
    ctx.roundRect(left, y - 2, to - left, 4, 2);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  bar(right, MUTED);
  bar(left + ((right - left) * at) / VIDEO.seconds, "oklch(0.577 0.245 27.325)");
}

/** How many are touching, filling up to a mark where there are enough, and green from there. */
function drawMeter(ctx: CanvasRenderingContext2D, x: number, moment: Moment) {
  const needed = neededTouches(moment.here, THRESHOLD_PERCENT);
  const most = Math.max(moment.here, needed);
  const bar = (from: number, height: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, STAGE.height - from - height, METER, height);
  };
  bar(0, HEIGHT, MUTED);
  bar(0, (HEIGHT * moment.touching) / most, moment.enough ? EMERALD : "oklch(0.922 0 0 / 0.6)");
  bar(Math.min((HEIGHT * needed) / most, HEIGHT - 3), 3, FOREGROUND);
}

/** The front screen: the video with its playhead under it, and the canvas beside them, with the touch bar between. */
export function drawFront(ctx: CanvasRenderingContext2D, moment: Moment) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, FRONT_WIDTH, FRONT_HEIGHT);
  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  drawHeader(ctx, moment.code);
  const canvas = (STAGE.width / 3) * moment.canvas;
  const video = STAGE.width - canvas - METER;
  drawVideo(ctx, moment.at, video);
  drawPlayhead(ctx, moment.at, video);
  drawMeter(ctx, video, moment);
  if (canvas > 1) {
    ctx.save();
    ctx.translate(STAGE.width - canvas, HEADER);
    ctx.beginPath();
    ctx.rect(0, 0, canvas, HEIGHT);
    ctx.clip();
    drawCanvas(ctx, { width: canvas, height: HEIGHT, top: HEIGHT * 0.05, touches: moment.touches });
    ctx.restore();
  }
  JOINING.drawCode(ctx, CODE, moment.code);
  ctx.restore();
}
