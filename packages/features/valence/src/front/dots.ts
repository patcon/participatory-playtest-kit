import type { FrontDisplay } from "../display.ts";
import { fade } from "./fade.ts";
import { dotRadius, GLOW, motion, step } from "./neighbourhoods.ts";
import type { World } from "./neighbourhoods.ts";
import type { PhoneRow } from "./phoneSummary.ts";

/** How fast the dots' space follows `clearTop`, as a time constant in seconds. */
const EASE_S = 0.35;
/** The most of the screen's height kept clear, so a small screen still has room for its dots. */
const MOST_CLEAR = 0.6;

/** Every phone's dot on one screen. */
export interface Dots {
  world: World;
  /** How much of the screen's top they're below now, in px. */
  top: number;
}

/** What the dots are laid out for and drawn on. */
export interface DotsScreen {
  width: number;
  height: number;
  display: Extract<FrontDisplay, { kind: "neighbourhoods" }>;
  dark: boolean;
}

/**
 * Moves `dots` on by `dt` seconds: their places, below the top `clearTop` px and easing to it as it
 * changes, and their colours, each fading to its phone's.
 */
export function stepDots(
  dots: Dots,
  phones: ReadonlyArray<PhoneRow>,
  dt: number,
  { width, height, display, dark, clearTop }: DotsScreen & { clearTop: number },
  random?: () => number,
): void {
  const glow = (GLOW - 1) * dotRadius(width, height);
  const clear = clearTop === 0 ? 0 : Math.min(clearTop + glow, height * MOST_CLEAR);
  dots.top += (clear - dots.top) * (1 - Math.exp(-dt / EASE_S));
  // The dots live in what's left below, as if it were the whole screen.
  step(dots.world, phones, dt, width, height - dots.top, display.tuning, random);
  for (const { id, v, activity } of phones) {
    const body = dots.world.get(id);
    if (body) {
      body.shown = fade(body.shown, v, dt, {
        idle: activity === "idle",
        zero: dark ? "grey" : "white",
        easing: display.easing,
      });
    }
  }
}

/** Draws `dots` as they are, each glowing while its phone's valence moves, over whatever `ctx` has. */
export function drawDots(
  ctx: CanvasRenderingContext2D,
  { world, top }: Dots,
  phones: ReadonlyArray<PhoneRow>,
  { width, height, display, dark }: DotsScreen,
): void {
  ctx.save();
  ctx.translate(0, top);
  const radius = dotRadius(width, height - top);
  for (const { id, v } of phones) {
    const body = world.get(id);
    if (!body?.shown) {
      continue;
    }
    const colour = `rgb(${body.shown.rgb.join(" ")})`;
    const m = v === null ? 0 : Math.abs(motion(body, display.tuning));
    if (m > 0.12) {
      ctx.globalAlpha = 0.28 * m;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(body.x, body.y, radius * (1.3 + (GLOW - 1.3) * m), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(body.x, body.y, radius, 0, Math.PI * 2);
    ctx.fill();
    // White dots at 0 need an edge to show on a light background.
    if (!dark) {
      ctx.strokeStyle = "rgb(0 0 0 / 0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}
