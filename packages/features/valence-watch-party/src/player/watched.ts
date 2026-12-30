import { z } from "zod";
import { VIDEO_ID } from "../videoId.ts";

const WatchedSchema = z.object({
  videoId: z.string().regex(VIDEO_ID),
  seconds: z.number().min(0),
});

/** How far a front has got in which video. */
export type Watched = z.infer<typeof WatchedSchema>;

/** `value` as a `Watched`, if it is one, as read back from storage. */
export function parseWatched(value: unknown): Watched | null {
  return WatchedSchema.safeParse(value).data ?? null;
}
