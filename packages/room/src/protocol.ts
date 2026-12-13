import { z } from "zod";
import type { Role } from "./feature.ts";

/**
 * The wire between a screen and its room. Actions go up through the room's one callable, `act`;
 * everything else is these frames.
 */

export const RoleSchema = z.enum(["participant", "emcee", "front"]) satisfies z.ZodType<Role>;

/** The socket's query. `pid` defaults to the connection id. */
export const ConnectQuery = z.object({ role: RoleSchema, pid: z.string().min(1).optional() });
export type ConnectQuery = z.infer<typeof ConnectQuery>;

/**
 * Room to screen. A view is whole each time, built by the same feature the screen was built
 * with, so the screen takes it as its feature's type without parsing it again.
 */
export const ServerMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("room.view"), view: z.unknown() }),
  z.object({ type: z.literal("room.ping") }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;

/** A screen's answer to `room.ping`. */
export const PONG = JSON.stringify({ type: "room.pong" });

/** The room's callable that takes every action. */
export const ACT = "act";

/** A server frame, or undefined for any other. */
export function parseServerMessage(data: unknown): ServerMessage | undefined {
  if (typeof data !== "string") {
    return undefined;
  }
  try {
    return ServerMessage.safeParse(JSON.parse(data)).data;
  } catch {
    return undefined;
  }
}

/** Answers `data` with `PONG` through `reply` if it's a ping, so the room keeps this screen. */
export function answerPing(data: unknown, reply: (message: string) => void): void {
  if (parseServerMessage(data)?.type === "room.ping") {
    reply(PONG);
  }
}
