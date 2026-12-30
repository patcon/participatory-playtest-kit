import type { AvatarStyle } from "../cursors.ts";
import type { Point, Touch } from "../point.ts";
import { createAvatarSprites } from "./avatarSprites.ts";
import { personColor } from "./personColor.ts";
import { createSprings } from "./springs.ts";

/** A cursor without a colour of its own. */
const GREY = "#d4d4d4";
/** A cursor's usual radius within its border, as a share of the canvas's smaller side, and the least it is, in px. */
const RADIUS = { share: 0.03, least: 13 };
/** The border around an avatar: in px when it's grey, or as a share of the radius when it has a colour to show. */
const BORDER = { grey: 2, coloured: 0.3 };
/** How much larger this phone's own cursor is than everyone else's. */
const MINE = 1.4;
/** How strongly the colour of a phone's own cursor colours its canvas. */
const TINT = 0.25;

export interface Scene {
  width: number;
  height: number;
  /** Everyone's fingers, by pid, as the room last sent them. */
  touches: ReadonlyMap<string, Touch>;
  /** This phone's own finger, drawn where it is now rather than as the room sends it back. */
  mine?: { pid: string; touch: Touch };
  avatars: AvatarStyle | null;
  sizePercent: number;
  /** Cursors' colours now, by pid, a new map whenever one changes. A phone's own also tints its canvas; a cursor without one is grey. */
  colors?: ReadonlyMap<string, string>;
  /** Draws every cursor grey, and leaves `colors` only the tint. */
  grey: boolean;
}

/**
 * Draws one canvas of cursors, frame by frame. It draws only when something changed since the last
 * frame, so a canvas where no one moves costs next to nothing.
 */
export function createPainter(): (ctx: CanvasRenderingContext2D, dt: number, scene: Scene) => void {
  const springs = createSprings();
  const sprites = createAvatarSprites();
  let drawn: ReadonlyArray<unknown> = [];

  const drawAvatar = (
    ctx: CanvasRenderingContext2D,
    style: AvatarStyle,
    pid: string,
    [cx, cy, radius]: [number, number, number],
  ) => {
    if (style === "colors") {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.fillStyle = personColor(pid);
      ctx.fill();
      return;
    }
    const sprite = sprites.get(style, pid);
    if (sprite) {
      ctx.drawImage(sprite, cx - radius, cy - radius, 2 * radius, 2 * radius);
    }
  };

  const drawCursor = (
    ctx: CanvasRenderingContext2D,
    pid: string,
    { x, y }: Point,
    { width, height, avatars, sizePercent, colors, grey }: Scene,
    scale: number,
  ) => {
    const usual = Math.max(RADIUS.least, RADIUS.share * Math.min(width, height));
    const radius = (scale * usual * sizePercent) / 100;
    const color = grey ? undefined : colors?.get(pid);
    // A plain dot has it too, so it's as large as an avatar.
    const border = color ? BORDER.coloured * radius : BORDER.grey;
    const [cx, cy] = [x * width, y * height];
    ctx.beginPath();
    ctx.arc(cx, cy, radius + border, 0, 2 * Math.PI);
    ctx.fillStyle = color ?? GREY;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "black";
    ctx.stroke();
    if (avatars) {
      drawAvatar(ctx, avatars, pid, [cx, cy, radius]);
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, scene: Scene) => {
    const { width, height, mine, colors } = scene;
    const tint = mine?.touch && colors?.get(mine.pid);
    ctx.clearRect(0, 0, width, height);
    if (tint) {
      ctx.globalAlpha = TINT;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    for (const [pid, cursor] of springs.cursors) {
      if (pid !== mine?.pid) {
        drawCursor(ctx, pid, cursor, scene, 1);
      }
    }
    if (mine?.touch) {
      drawCursor(ctx, mine.pid, mine.touch, scene, MINE);
    }
  };

  return (ctx, dt, scene) => {
    const { width, height, touches, mine, avatars, sizePercent, colors, grey } = scene;
    const aimed = springs.aim(touches);
    const moved = springs.step(dt);
    const now = [width, height, mine?.touch, avatars, sizePercent, colors, grey, sprites.ready()];
    if (aimed || moved || now.some((value, i) => value !== drawn[i])) {
      drawn = now;
      draw(ctx, scene);
    }
  };
}
