import type { Keypad } from "./story.ts";

/** A phone's screen in CSS pixels, about as the app lays it out. */
export const KEYPAD_WIDTH = 352;
export const KEYPAD_HEIGHT = 752;

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✕"];
const SANS = "system-ui, sans-serif";
const MONO = "ui-monospace, Menlo, monospace";

/** The participant's screen while mapping, in the app's dark theme: their code, and a pad to enter a neighbour's. */
export function drawKeypad(ctx: CanvasRenderingContext2D, keypad: Keypad) {
  const scale = ctx.canvas.width / KEYPAD_WIDTH;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = "#0c0c0f";
  ctx.fillRect(0, 0, KEYPAD_WIDTH, KEYPAD_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const text = (words: string, y: number, font: string, colour: string, spacing = 0) => {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.letterSpacing = `${spacing}px`;
    // Spacing also follows the last letter, which would put the words off centre.
    ctx.fillText(words, KEYPAD_WIDTH / 2 + spacing / 2, y);
    ctx.letterSpacing = "0px";
  };
  text("Your code", 92, `500 15px ${SANS}`, "#a1a1aa");
  text(keypad.code, 138, `600 50px ${MONO}`, "#fafafa", 10);
  text("Enter a neighbour’s code", 188, `15px ${SANS}`, "#a1a1aa");
  text(keypad.digits.padEnd(4, "·"), 228, `32px ${MONO}`, "#fafafa", 9);
  text(keypad.feedback, 268, `16px ${SANS}`, "#34d399");

  ctx.strokeStyle = "#3f3f46";
  ctx.lineWidth = 1.5;
  const button = (x: number, y: number, width: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, width, 56, 10);
    ctx.fillStyle = "#1c1c21";
    ctx.fill();
    ctx.stroke();
  };
  for (const [i, key] of KEYS.entries()) {
    const x = 48 + (i % 3) * 88;
    const y = 292 + Math.floor(i / 3) * 64;
    button(x, y, 80);
    ctx.font = `24px ${SANS}`;
    ctx.fillStyle = "#fafafa";
    ctx.fillText(key, x + 40, y + 29);
  }
  button(48, 564, 256);
  text("Show me on the map", 593, `500 16px ${SANS}`, "#fafafa");
  const links = `${keypad.links} ${keypad.links === 1 ? "link" : "links"}`;
  text(links, 648, `15px ${SANS}`, "#a1a1aa");
}
