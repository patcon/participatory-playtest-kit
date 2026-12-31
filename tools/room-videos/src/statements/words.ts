import { BACKGROUND, FONT, FOREGROUND } from "../chrome.ts";
import { FRONT_SCALE, STAGE } from "../stage.ts";
import { linesOf } from "../start-screen.ts";

/** What's under the front's header. */
export const HEADER = 48;
export const AREA = { width: STAGE.width, height: STAGE.height - HEADER };

const LEADING = 1.25;
const TOP = 112;
const WIDEST = 0.84 * AREA.width;

/** The app's halo in the page's own colour, which keeps words legible over the dots: how far each layer blurs, in their size. */
const HALO = [0.08, 0.25, 0.6];

function drawWithHalo(ctx: CanvasRenderingContext2D, words: string, size: number, y: number) {
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = FOREGROUND;
  ctx.shadowColor = BACKGROUND;
  for (const blur of HALO.toReversed()) {
    // A shadow's blur isn't scaled with what's drawn.
    ctx.shadowBlur = blur * size * FRONT_SCALE;
    ctx.fillText(words, AREA.width / 2, y);
  }
  ctx.shadowBlur = 0;
}

interface Layout {
  size: number;
  lines: ReadonlyArray<string>;
  /** From the area's top to the words' bottom, which the dots keep below. */
  height: number;
}

const measuring = new OffscreenCanvas(1, 1).getContext("2d")!;

/** A statement as large as the app has it for its length, in lines about as long as each other. */
export function layOut(text: string): Layout {
  const [wide, tall] = text.length <= 60 ? [0.036, 0.07] : [0.03, 0.06];
  const size = Math.min(wide * AREA.width, tall * AREA.height);
  measuring.font = `600 ${size}px ${FONT}`;
  const { length } = linesOf(measuring, text, WIDEST);
  let width = WIDEST;
  while (linesOf(measuring, text, width - 1).length === length) {
    width -= 1;
  }
  const lines = linesOf(measuring, text, width);
  return { size, lines, height: TOP + length * size * LEADING };
}

export function drawStatement(ctx: CanvasRenderingContext2D, { size, lines }: Layout) {
  for (const [i, line] of lines.entries()) {
    drawWithHalo(ctx, line, size, TOP + (i + 0.5) * size * LEADING + 1);
  }
}

const COUNTDOWN = Math.max(64, 0.28 * AREA.height);

/** The seconds left, large, at the bottom. */
export function drawCountdown(ctx: CanvasRenderingContext2D, seconds: number) {
  drawWithHalo(ctx, String(seconds), COUNTDOWN, AREA.height * 0.97 - COUNTDOWN / 2);
}
