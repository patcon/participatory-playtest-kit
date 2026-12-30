import { boxOf } from "@workspace/ui/lib/floating-qr";
import { neededTouches } from "../../../../packages/features/valence-watch-party/src/gate.ts";
import { clock } from "../../../../packages/features/valence-watch-party/src/wording.ts";
import { FRONT_HEIGHT, FRONT_SCALE, FRONT_WIDTH, STAGE } from "../stage.ts";
import { drawThumb, drawWords } from "./canvas.ts";
import { VIDEO, drawnStill, stillAt } from "./footage.ts";
import { JOINING, THRESHOLD_PERCENT } from "./story.ts";
import type { Moment } from "./story.ts";

const HEADER = 48;
const PLAYHEAD = 40;
/** The bar and the thumbs are a little larger than the app's, to read from the back row. */
const METER = 13;
const THUMB = 13;
/** How much of the front the canvas has. */
const CANVAS_SHARE = 1 / 3;
const HEIGHT = STAGE.height - HEADER;
const GREY = "#a1a1a1";
const SANS = "system-ui, sans-serif";

/** On the canvas's side, as the app has it, but as large as the other demos'. */
const qr = boxOf({ left: 1, top: 0.64, size: 1 / 3 }, { width: STAGE.width, height: HEIGHT });
const CODE = { ...qr, top: qr.top + HEADER };

function drawHeader(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#fafafa";
  ctx.font = `600 16px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(VIDEO.title, STAGE.width / 2, HEADER / 2);
  ctx.beginPath();
  ctx.arc(STAGE.width - 24, HEADER / 2, 5, 0, 2 * Math.PI);
  ctx.fillStyle = "#10b981";
  ctx.fill();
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
  const [left, right] = [58, width - 58];
  ctx.font = `13px ${SANS}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = GREY;
  ctx.textAlign = "left";
  ctx.fillText(clock(Math.floor(at)), 12, y);
  ctx.textAlign = "right";
  ctx.fillText(clock(VIDEO.seconds), width - 12, y);
  const bar = (to: number, colour: string) => {
    ctx.beginPath();
    ctx.roundRect(left, y - 2.5, to - left, 5, 2.5);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  bar(right, "#333338");
  bar(left + ((right - left) * at) / VIDEO.seconds, "#e7000b");
}

/** How many are touching, filling up to a mark where there are enough, and green from there. */
function drawMeter(ctx: CanvasRenderingContext2D, x: number, moment: Moment) {
  const needed = neededTouches(moment.here, THRESHOLD_PERCENT);
  const most = Math.max(moment.here, needed);
  const bar = (from: number, height: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, STAGE.height - from - height, METER, height);
  };
  bar(0, HEIGHT, "#26262b");
  bar(0, (HEIGHT * moment.touching) / most, moment.enough ? "#10b981" : "#8f8f96");
  bar(Math.min((HEIGHT * needed) / most, HEIGHT - 3), 3, "#fafafa");
}

/** The canvas with everyone's thumbs, `width` across. */
function drawCanvas(ctx: CanvasRenderingContext2D, width: number, { thumbs }: Moment) {
  ctx.save();
  ctx.translate(STAGE.width - width, HEADER);
  ctx.beginPath();
  ctx.rect(0, 0, width, HEIGHT);
  ctx.clip();
  drawWords(ctx, { width, height: HEIGHT, size: 18, top: HEIGHT * 0.05 });
  for (const { x, y } of thumbs) {
    drawThumb(ctx, x * width, y * HEIGHT, THUMB);
  }
  ctx.restore();
}

/** The front screen: the video with its playhead under it, and the canvas beside them, with the touch bar between. */
export function drawFront(ctx: CanvasRenderingContext2D, moment: Moment) {
  ctx.fillStyle = "#121217";
  ctx.fillRect(0, 0, FRONT_WIDTH, FRONT_HEIGHT);
  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  drawHeader(ctx);
  const canvas = STAGE.width * CANVAS_SHARE * moment.canvas;
  const video = STAGE.width - canvas - METER;
  drawVideo(ctx, moment.at, video);
  drawPlayhead(ctx, moment.at, video);
  drawMeter(ctx, video, moment);
  if (canvas > 1) {
    drawCanvas(ctx, canvas, moment);
  }
  JOINING.drawCode(ctx, CODE, moment.code);
  ctx.restore();
}
