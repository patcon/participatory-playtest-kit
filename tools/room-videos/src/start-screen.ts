import { BACKGROUND, FONT, FOREGROUND, MUTED_FOREGROUND, drawPhoneHeader } from "./chrome.ts";
import { PHONE_HEIGHT, PHONE_WIDTH } from "./stage.ts";

/** `words` in lines no wider than `width`, in the font that's set. */
export function linesOf(
  ctx: Pick<CanvasRenderingContext2D, "measureText">,
  words: string,
  width: number,
): Array<string> {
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

/** Draws `words` in lines of 24 round `middle`, as wide as they fit, down from `y`, and returns where they end. */
export function drawParagraph(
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

/** What little light it gives off. */
export const START_GLOW = 0.09;

const BUTTON_HEIGHT = 36;
const GAP = 24;

/** What an app's start screen says, and how wide that makes its button. */
interface StartScreen {
  title: string;
  /** What to do: in words, or as a picture that's `size` across, drawn from its top left. */
  instruction: string | { size: number; draw: (x: number, y: number) => void };
  start: { label: string; width: number };
}

/** The screen a phone opens on, the app's `StartScreen` in its dark theme, with its button held down or not. */
export function drawStart(
  ctx: CanvasRenderingContext2D,
  { title, instruction, start }: StartScreen,
  pressed: boolean,
) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const middle = PHONE_WIDTH / 2;
  const width = PHONE_WIDTH - 64;
  ctx.font = `400 16px ${FONT}`;
  const tall =
    typeof instruction === "string"
      ? linesOf(ctx, instruction, width).length * 24
      : instruction.size;
  const top = (PHONE_HEIGHT - 32 - tall - BUTTON_HEIGHT - 2 * GAP) / 2;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.fillText(title, middle, top + 16);
  const under = top + 32 + GAP;
  if (typeof instruction === "string") {
    drawParagraph(ctx, instruction, { middle, y: under, width });
  } else {
    instruction.draw(middle - instruction.size / 2, under);
  }
  const y = under + tall + GAP + (pressed ? 1 : 0);
  ctx.beginPath();
  ctx.roundRect(middle - start.width / 2, y, start.width, BUTTON_HEIGHT, 10);
  ctx.fillStyle = pressed ? "oklch(0.75 0 0)" : "oklch(0.922 0 0)";
  ctx.fill();
  ctx.font = `500 14px ${FONT}`;
  ctx.fillStyle = "oklch(0.205 0 0)";
  ctx.fillText(start.label, middle, y + BUTTON_HEIGHT / 2 + 0.5);
  drawPhoneHeader(ctx);
}
