import { z } from "zod";
import { RoleSchema } from "@workspace/room";
import type { Role } from "@workspace/room";

/** Where the canvas's room is, for `routeRoom` and for screens: `/agents/tldraw/:session`. */
export const tldraw = { name: "tldraw" };

/** How big the canvas is, in page units: 16:9, as most front screens are. Everyone's marks stay on it. */
export const BOARD = { width: 1920, height: 1080 };

/**
 * The socket's query. tldraw's client adds `storeId`, one per mounted canvas and the same when it
 * reconnects. It adds `sessionId` too, but that's one per tab, and a tab can show two canvases.
 */
export const TldrawQuery = z.object({ role: RoleSchema, storeId: z.string().min(1) });

/** Everyone draws on the canvas except the front, which only shows it. */
export function canDraw(role: Role): boolean {
  return role !== "front";
}
