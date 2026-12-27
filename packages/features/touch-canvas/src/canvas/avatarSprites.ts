import type { AvatarStyle } from "./avatarStyles.ts";

/** An avatar's bitmap, across: enough for the largest cursor on a 1080p front at twice the pixels. */
const SPRITE_PX = 128;

export interface AvatarSprites {
  /** `pid`'s avatar; undefined until it's ready, and from then on `ready` counts one more. */
  get: (style: AvatarStyle, pid: string) => HTMLCanvasElement | undefined;
  /** How many have been made. */
  ready: () => number;
}

/**
 * Each participant's avatar as a bitmap, drawn once: an SVG image is drawn afresh every time a
 * canvas uses it, which is slow with a crowd. DiceBear downloads when the first avatar is asked for.
 */
export function createAvatarSprites(): AvatarSprites {
  const sprites = new Map<string, HTMLCanvasElement | null>();
  let made = 0;
  const make = async (key: string, style: AvatarStyle, pid: string) => {
    const { avatarImage } = await import("./avatarImage.ts");
    const image = new Image();
    image.src = avatarImage(style, pid, SPRITE_PX);
    await image.decode();
    const sprite = document.createElement("canvas");
    sprite.width = SPRITE_PX;
    sprite.height = SPRITE_PX;
    sprite.getContext("2d")?.drawImage(image, 0, 0, SPRITE_PX, SPRITE_PX);
    sprites.set(key, sprite);
    made += 1;
  };
  return {
    get(style, pid) {
      const key = `${style}:${pid}`;
      const sprite = sprites.get(key);
      if (sprite === undefined) {
        sprites.set(key, null);
        // Its cursor stays a plain dot.
        make(key, style, pid).catch((error: unknown) => console.error("No avatar", error));
      }
      return sprite ?? undefined;
    },
    ready: () => made,
  };
}
