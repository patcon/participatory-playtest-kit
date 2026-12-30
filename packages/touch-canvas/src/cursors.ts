import { z } from "zod";

/** The avatars that are pictures: DiceBear styles in the public domain (CC0), so a canvas needs no credits. */
export const PICTURE_STYLES = ["thumbs", "shapes", "pixelArt", "lorelei"] as const;

export type PictureStyle = (typeof PICTURE_STYLES)[number];

/** The avatars on offer: a colour of each person's own, or a picture. */
export const AVATAR_STYLES = ["colors", ...PICTURE_STYLES] as const;

export type AvatarStyle = (typeof AVATAR_STYLES)[number];

/** The least and the most a cursor's size can be, in percent of its usual. */
export const CURSOR_SIZE = { min: 50, max: 300 };

/** Everyone's cursors, as the emcee sets them for every screen. */
export interface CursorSettings {
  /** Whether phones see everyone else's cursors, and not only their own. */
  cursorsOnPhones: boolean;
  /** An avatar on each cursor, or null for a plain dot of the same size. */
  avatars: AvatarStyle | null;
  /** How large each is, in percent of its usual size. */
  sizePercent: number;
}

/** Strict, as is a feature's that extends it: a setting it doesn't have is refused, not dropped. */
export const CursorSettingsSchema = z.strictObject({
  cursorsOnPhones: z.boolean(),
  avatars: z.enum(AVATAR_STYLES).nullable(),
  sizePercent: z.number().int().min(CURSOR_SIZE.min).max(CURSOR_SIZE.max),
}) satisfies z.ZodType<CursorSettings>;

export const DEFAULT_CURSORS: CursorSettings = {
  cursorsOnPhones: true,
  avatars: null,
  sizePercent: 100,
};
