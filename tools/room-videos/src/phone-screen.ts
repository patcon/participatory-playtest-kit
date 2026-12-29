import { drawQr } from "./qr.ts";
import type { Keypad, PhoneScreen } from "./story.ts";

/** A phone's screen in CSS pixels, about as the app lays it out. */
export const PHONE_WIDTH = 352;
export const PHONE_HEIGHT = 752;

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✕"];
const SANS = "system-ui, sans-serif";
const MONO = "ui-monospace, Menlo, monospace";

/** The participant's screen while mapping, in the app's dark theme: their code, and a pad to enter a neighbour's. */
function drawKeypad(ctx: CanvasRenderingContext2D, keypad: Keypad) {
  ctx.fillStyle = "#0c0c0f";
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const text = (words: string, y: number, font: string, colour: string, spacing = 0) => {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.letterSpacing = `${spacing}px`;
    // Spacing also follows the last letter, which would put the words off centre.
    ctx.fillText(words, PHONE_WIDTH / 2 + spacing / 2, y);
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

const CODE_SIDE = 200;
/** How far off the middle the code starts: out of sight, whichever side it comes from. */
const CODE_AWAY = 520;

/** The phone's camera in the dark: nothing, then the code sliding in, a little askew, and corners round it once it's read. */
function drawCamera(ctx: CanvasRenderingContext2D, { away, from, found }: PhoneScreen) {
  ctx.fillStyle = "#060608";
  ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
  ctx.save();
  ctx.translate(
    PHONE_WIDTH / 2 + Math.cos(from) * away * CODE_AWAY,
    PHONE_HEIGHT / 2 + Math.sin(from) * away * CODE_AWAY,
  );
  ctx.rotate(away * 0.5 * Math.sign(Math.cos(from)));
  drawQr(ctx, CODE_SIDE);
  if (found) {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    const [out, arm] = [CODE_SIDE / 2 + 20, 36];
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x * (out - arm), y * out);
      ctx.lineTo(x * out, y * out);
      ctx.lineTo(x * out, y * (out - arm));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A phone's screen as they join and map: the camera, which gives way to the keypad. */
export function drawPhoneScreen(ctx: CanvasRenderingContext2D, screen: PhoneScreen) {
  const scale = ctx.canvas.width / PHONE_WIDTH;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (screen.joined < 1) {
    drawCamera(ctx, screen);
  }
  if (screen.joined > 0) {
    ctx.globalAlpha = screen.joined;
    drawKeypad(ctx, screen.keypad);
    ctx.globalAlpha = 1;
  }
}
