import type { Point } from "./story.ts";

type Word = "agree" | "disagree" | "pass";

/** The word a thumb is nearest, which stands out: the app's corners, as a share of each. */
function wordAt({ x, y }: Point): Word {
  const [agree, disagree] = [0.95 - y, 0.95 - x];
  const pass = 0.9 - agree - disagree;
  if (pass > agree && pass > disagree) {
    return "pass";
  }
  return agree > disagree ? "agree" : "disagree";
}

interface CornerWords {
  width: number;
  height: number;
  /** The text's size, and how far down the top corner's word starts. */
  size: number;
  top: number;
  /** A phone's own thumb, whose word stands out. */
  mine?: Point | null;
}

/** The words in the canvas's corners, as the app starts with. */
export function drawWords(
  ctx: CanvasRenderingContext2D,
  { width, height, size, top, mine }: CornerWords,
) {
  const at = mine && wordAt(mine);
  const word = (is: Word, x: number, y: number) => {
    ctx.save();
    ctx.globalAlpha *= at === is ? 1 : at ? 0.4 : 0.8;
    ctx.font = `600 ${size * (at === is ? 1.1 : 1)}px system-ui, sans-serif`;
    ctx.fillStyle = "#fafafa";
    ctx.textBaseline = "middle";
    ctx.textAlign = is === "disagree" ? "left" : "right";
    ctx.fillText(is.toUpperCase(), x, y);
    ctx.restore();
  };
  word("agree", width * 0.95, top + size / 2);
  word("pass", width * 0.95, height * 0.95 - size / 2);
  word("disagree", width * 0.05, height * 0.95 - size / 2);
}

/** Someone's thumb: the app's plain grey dot, for cursors with no avatar and no colour for their valence. */
export function drawThumb(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = "#d4d4d4";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#000";
  ctx.stroke();
}
