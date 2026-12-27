import { valenceColor } from "@workspace/valence/parts";
import { valenceAt } from "../geometry.ts";
import type { Point } from "../geometry.ts";
import type { Touch } from "../report.ts";
import { createAvatarSprites } from "./avatarSprites.ts";
import type { AvatarStyle } from "./avatarStyles.ts";
import { createSprings } from "./springs.ts";

/** A cursor over an image, where a valence's colour would say something the image doesn't. */
const OVER_IMAGE = "#d4d4d4";
/** A cursor's radius, as a share of the canvas's smaller side, and the least it is, in px: a dot, or an avatar. */
const DOT = { share: 0.01, least: 5 };
const AVATAR = { share: 0.03, least: 13 };
/** How much larger this phone's own cursor is than everyone else's. */
const MINE = 1.4;
/** How strongly a phone's own valence colours its canvas. */
const TINT = 0.25;

export interface Scene {
  width: number;
  height: number;
  /** Everyone's fingers, by pid, as the room last sent them. */
  touches: ReadonlyMap<string, Touch>;
  /** This phone's own finger, drawn where it is now rather than as the room sends it back. */
  mine?: { pid: string; touch: Touch };
  avatars: AvatarStyle | null;
  /** Whether valence colours the cursors, and the canvas under a phone's own finger. */
  coloured: boolean;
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
    { width, height, avatars, coloured }: Scene,
    scale: number,
  ) => {
    const size = avatars ? AVATAR : DOT;
    const radius = scale * Math.max(size.least, size.share * Math.min(width, height));
    const sprite = avatars ? sprites.get(avatars, pid) : undefined;
    const [cx, cy] = [x * width, y * height];
    ctx.beginPath();
    ctx.arc(cx, cy, sprite ? radius + 2 : radius, 0, 2 * Math.PI);
    ctx.fillStyle = coloured ? valenceColor(valenceAt({ x, y })) : OVER_IMAGE;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "black";
    ctx.stroke();
    if (sprite) {
      ctx.drawImage(sprite, cx - radius, cy - radius, 2 * radius, 2 * radius);
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, scene: Scene) => {
    const { width, height, mine, coloured } = scene;
    ctx.clearRect(0, 0, width, height);
    if (mine?.touch && coloured) {
      ctx.globalAlpha = TINT;
      ctx.fillStyle = valenceColor(valenceAt(mine.touch));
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
    const { width, height, touches, mine, avatars, coloured } = scene;
    const aimed = springs.aim(touches);
    const moved = springs.step(dt);
    const now = [width, height, mine?.touch, avatars, coloured, sprites.ready()];
    if (aimed || moved || now.some((value, i) => value !== drawn[i])) {
      drawn = now;
      draw(ctx, scene);
    }
  };
}
