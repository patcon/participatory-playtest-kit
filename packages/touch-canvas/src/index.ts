/** What a feature's state, streams and sims need of the canvas: no React, so a Worker can import it. */
export { createSprings } from "./canvas/springs.ts";
export type { Springs } from "./canvas/springs.ts";
export { samePlace, snapPoint, TouchSchema } from "./point.ts";
export type { Point, Touch } from "./point.ts";
export { AVATAR_STYLES, CURSOR_SIZE, CursorSettingsSchema, DEFAULT_CURSORS } from "./cursors.ts";
export type { AvatarStyle, CursorSettings } from "./cursors.ts";
