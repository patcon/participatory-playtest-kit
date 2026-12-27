import { z } from "zod";

/** The avatars on offer: DiceBear styles in the public domain (CC0), so a canvas needs no credits. */
export const AVATAR_STYLES = ["thumbs", "shapes", "pixelArt", "lorelei"] as const;

export type AvatarStyle = (typeof AVATAR_STYLES)[number];

/** Everyone's cursors, as the emcee sets them for every screen. */
export interface CursorSettings {
  /** Whether phones see everyone else's cursors, and not only their own. */
  cursorsOnPhones: boolean;
  /** An avatar on each cursor, or null for a plain dot. */
  avatars: AvatarStyle | null;
}

/** Strict, as is a feature's that extends it: a setting it doesn't have is refused, not dropped. */
export const CursorSettingsSchema = z.strictObject({
  cursorsOnPhones: z.boolean(),
  avatars: z.enum(AVATAR_STYLES).nullable(),
}) satisfies z.ZodType<CursorSettings>;

export const DEFAULT_CURSORS: CursorSettings = { cursorsOnPhones: true, avatars: null };
