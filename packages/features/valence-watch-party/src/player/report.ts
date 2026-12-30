import { z } from "zod";
import { VIDEO_ID } from "../videoId.ts";

const videoId = z.string().regex(VIDEO_ID);
const wholeSeconds = z.number().int().min(0);

/**
 * What a front's player is doing: `cued` is loaded and not yet played, `blocked` waits for a click on
 * the front before the browser lets it play, and `failed` is a video YouTube won't play there. Where
 * it is in the video, and the video's length, are known once it has loaded.
 */
export const PlayerReportSchema = z.discriminatedUnion("status", [
  z.object({ status: z.enum(["loading", "failed"]), videoId }),
  z.object({
    status: z.enum(["cued", "blocked", "playing", "paused", "buffering", "ended"]),
    videoId,
    seconds: wholeSeconds,
    duration: wholeSeconds,
  }),
]);

export type PlayerReport = z.infer<typeof PlayerReportSchema>;

export type PlayerStatus = PlayerReport["status"];
