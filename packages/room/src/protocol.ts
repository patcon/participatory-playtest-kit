import { z } from "zod";
import type { Role } from "./feature.ts";

/**
 * The wire between a screen and its room. Actions go up through the room's one callable, `act`;
 * everything else is these frames.
 */

export const RoleSchema = z.enum(["participant", "emcee", "front"]) satisfies z.ZodType<Role>;

/**
 * The socket's query. `pid` defaults to the connection id. `views: "none"` is for a screen that
 * shows nothing, such as a simulated participant: the room sends it no views, only pings. `streams:
 * "none"` is for a participant that reads no one's samples, even where its feature shares them.
 */
export const ConnectQuery = z.object({
  role: RoleSchema,
  pid: z.string().min(1).optional(),
  views: z.literal("none").optional(),
  streams: z.literal("none").optional(),
});
export type ConnectQuery = z.infer<typeof ConnectQuery>;

/** Participant ids, or on a host stream, connection ids, to a channel's latest sample from each. */
const SamplesByPid = z.record(z.string(), z.unknown());

/**
 * Room to screen. A view is whole each time, built by the same feature the screen was built
 * with, so the screen takes it as its feature's type without parsing it again; so are samples,
 * which the room parsed against their channel's schema.
 *
 * `room.stream` goes to the emcee and the front, and to participants for the channels their feature
 * shares with them (`participantStreams`): the current set right after they connect, then only what
 * changed. One marked `whole` replaces everything the screen had. Otherwise apply `left` first, forgetting each of those participants' values on
 * every channel, then `cleared`, forgetting a participant's value on one channel, then `samples`,
 * the latest by channel and pid. `samples` holds the feature's derived channels' values too, by
 * their own channels; `cleared` is only for those, when a participant still here has a value no
 * more, and is left out when empty. On a feature's host streams, the emcee's or the front's
 * connection id stands where a pid does, in `samples` and `left` alike.
 */
export const ServerMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("room.view"), view: z.unknown() }),
  z.object({ type: z.literal("room.ping") }),
  z.object({
    type: z.literal("room.stream"),
    samples: z.record(z.string(), SamplesByPid),
    left: z.array(z.string()),
    whole: z.boolean().optional(),
    cleared: z.record(z.string(), z.array(z.string())).optional(),
  }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;
export type StreamMessage = Extract<ServerMessage, { type: "room.stream" }>;

/**
 * A screen's latest value on one or more channels its role sends on: a plain socket frame, not an action.
 * The room keeps only the latest per channel and answers nothing, so a screen sends one when a value
 * changes and again when its socket reopens. Values that change together go in one frame, so a phone
 * sending two channels costs the room no more messages than one.
 */
const SampleMessage = z.object({
  type: z.literal("room.sample"),
  samples: z.record(z.string(), z.unknown()),
});
export type SampleMessage = z.infer<typeof SampleMessage>;

/** The frame for `samples`, the latest value by channel. */
export function sampleFrame(samples: SampleMessage["samples"]): string {
  return JSON.stringify({ type: "room.sample", samples } satisfies SampleMessage);
}

/** A sample frame, or undefined for any other. Its values are still to be checked against their channels. */
export function parseSample(data: unknown): SampleMessage | undefined {
  if (typeof data !== "string") {
    return undefined;
  }
  try {
    return SampleMessage.safeParse(JSON.parse(data)).data;
  } catch {
    return undefined;
  }
}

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
