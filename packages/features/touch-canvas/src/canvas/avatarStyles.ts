/** The avatars on offer: DiceBear styles in the public domain (CC0), so a canvas needs no credits. */
export const AVATAR_STYLES = ["thumbs", "shapes", "pixelArt", "lorelei"] as const;

export type AvatarStyle = (typeof AVATAR_STYLES)[number];
