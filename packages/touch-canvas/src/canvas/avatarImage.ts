import { lorelei, pixelArt, shapes, thumbs } from "@dicebear/collection";
import { createAvatar } from "@dicebear/core";
import type { PictureStyle } from "../cursors.ts";

/** `seed`'s round avatar as an SVG data URI, `size` px across, drawn here: no request leaves the device. */
export function avatarImage(style: PictureStyle, seed: string, size: number): string {
  const options = { seed, size, radius: 50 };
  switch (style) {
    case "thumbs":
      return createAvatar(thumbs, options).toDataUri();
    case "shapes":
      return createAvatar(shapes, options).toDataUri();
    case "pixelArt":
      return createAvatar(pixelArt, options).toDataUri();
    case "lorelei":
      return createAvatar(lorelei, options).toDataUri();
  }
}
