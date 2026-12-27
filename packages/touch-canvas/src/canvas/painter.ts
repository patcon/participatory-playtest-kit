import type { AvatarStyle } from "../cursors.ts";
import type { Point, Touch } from "../point.ts";
import { createAvatarSprites } from "./avatarSprites.ts";
import { createSprings } from "./springs.ts";

/** A cursor where a place has no colour of its own. */
const GREY = "#d4d4d4";
/** A cursor's radius, as a share of the canvas's smaller side, and the least it is, in px: a dot, or an avatar. */
const DOT = { share: 0.01, least: 5 };
const AVATAR = { share: 0.03, least: 13 };
/** How much larger this phone's own cursor is than everyone else's. */
const MINE = 1.4;
/** How strongly the colour of a phone's own place colours its canvas. */
const TINT = 0.25;

export interface Scene {
  width: number;
  height: number;
  /** Everyone's fingers, by pid, as the room last sent them. */
  touches: ReadonlyMap<string, Touch>;
  /** This phone's own finger, drawn where it is now rather than as the room sends it back. */
  mine?: { pid: string; touch: Touch };
  avatars: AvatarStyle | null;
  /** A place's colour, for the cursor there, and for the canvas under a phone's own finger; without it cursors are grey. */
  colorAt?: (point: Point) => string;
}

/**
 * Draws one canvas of cursors, frame by frame. It draws only when something changed since the last
 * frame, so a canvas where no one moves costs next to nothing.
 */
export function createPainter(): (ctx: CanvasRenderingContext2D, dt: number, scene: Scene) => void {
  const springs = createSprings();
  const sprites = createAvatarSprites();
  let drawn: ReadonlyArray<unknown> = [];

  const drawCursor = (
    ctx: CanvasRenderingContext2D,
    pid: string,
    { x, y }: Point,
    { width, height, avatars, colorAt }: Scene,
    scale: number,
  ) => {
    const size = avatars ? AVATAR : DOT;
    const radius = scale * Math.max(size.least, size.share * Math.min(width, height));
    const sprite = avatars ? sprites.get(avatars, pid) : undefined;
    const [cx, cy] = [x * width, y * height];
    ctx.beginPath();
    ctx.arc(cx, cy, sprite ? radius + 2 : radius, 0, 2 * Math.PI);
    ctx.fillStyle = colorAt?.({ x, y }) ?? GREY;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "black";
    ctx.stroke();
    if (sprite) {
      ctx.drawImage(sprite, cx - radius, cy - radius, 2 * radius, 2 * radius);
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, scene: Scene) => {
    const { width, height, mine, colorAt } = scene;
    ctx.clearRect(0, 0, width, height);
    if (mine?.touch && colorAt) {
      ctx.globalAlpha = TINT;
      ctx.fillStyle = colorAt(mine.touch);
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
    const { width, height, touches, mine, avatars, colorAt } = scene;
    const aimed = springs.aim(touches);
    const moved = springs.step(dt);
    const now = [width, height, mine?.touch, avatars, colorAt, sprites.ready()];
    if (aimed || moved || now.some((value, i) => value !== drawn[i])) {
      drawn = now;
      draw(ctx, scene);
    }
  };
}
