import { circleOnStage } from "@workspace/seat-map/perspective";
import { DEFAULT_SCRUB } from "@workspace/seat-map/scrub";
import { DEFAULT_QR_PLACEMENT, boxOf } from "@workspace/ui/lib/floating-qr";
import type { Moment } from "./story.ts";
import { drawQr } from "./qr.ts";
import { STAGE } from "./stage.ts";

export const FRONT_WIDTH = 1600;
export const FRONT_HEIGHT = 900;
const SCALE = FRONT_WIDTH / STAGE.width;
/** A little larger than the app's, to read from the back row. */
const DOT = 10;
const FLASH_SECONDS = 1.5;
/** Where the app opens it: floating in the bottom left corner. */
const CODE = boxOf(DEFAULT_QR_PLACEMENT, STAGE);

/** The front screen: a code to join by, the map forming, spread out, then with a circle swept over it. */
export function drawFront(
  ctx: CanvasRenderingContext2D,
  { dots, links, scrubbing, pointer, levels, code }: Moment,
) {
  ctx.fillStyle = "#121217";
  ctx.fillRect(0, 0, FRONT_WIDTH, FRONT_HEIGHT);
  ctx.save();
  ctx.scale(SCALE, SCALE);

  const line = ([a, b]: readonly [string, string]) => {
    const [from, to] = [dots.get(a)!, dots.get(b)!];
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#54545f";
  for (const { link } of links) {
    line(link);
  }
  // Each new link flashes amber, then fades.
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#fbbf24";
  for (const { link, age } of links) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - age / FLASH_SECONDS) / 0.6));
    line(link);
  }
  ctx.globalAlpha = 1;

  for (const [id, { x, y, scale }] of dots) {
    ctx.beginPath();
    ctx.arc(x, y, DOT * scale, 0, 2 * Math.PI);
    ctx.fillStyle = scrubbing ? "#83838f" : "#e4e4ea";
    ctx.fill();
    ctx.globalAlpha = levels.get(id) ?? 0;
    ctx.fillStyle = DEFAULT_SCRUB.colour.hex;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = "#8b8b97";
  ctx.font = "17px system-ui, sans-serif";
  ctx.textAlign = "center";
  const count = `${links.length} ${links.length === 1 ? "link" : "links"}`;
  ctx.fillText(
    `${dots.size} ${dots.size === 1 ? "person" : "people"} · ${count}`,
    STAGE.width / 2,
    STAGE.height - 14,
  );

  if (code > 0) {
    ctx.save();
    ctx.globalAlpha = code;
    ctx.translate(CODE.left + CODE.size / 2, CODE.top + CODE.size / 2);
    drawQr(ctx, CODE.size * (0.8 + 0.2 * code));
    ctx.restore();
  }

  if (pointer) {
    ctx.beginPath();
    for (const { x, y } of circleOnStage(pointer, DEFAULT_SCRUB.radius)) {
      ctx.lineTo(x * STAGE.width, y * STAGE.height);
    }
    ctx.closePath();
    ctx.fillStyle = "rgb(255 255 255 / 0.1)";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3.6;
    ctx.stroke();
  }
  ctx.restore();
}
