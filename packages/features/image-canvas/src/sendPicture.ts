import { z } from "zod";
import { AddedPictureSchema, picturesPath } from "./pictures.ts";
import type { PictureId } from "./pictures.ts";

const AnswerSchema = z.union([
  z.object({ picture: AddedPictureSchema }),
  z.object({ error: z.string() }),
]);

/** Has the Worker keep a picture for `session`: an image itself, or an https link to one. Rejects in words for the emcee. */
export async function sendPicture(session: string, picture: Blob | string): Promise<PictureId> {
  const link = typeof picture === "string";
  const response = await fetch(picturesPath(session), {
    method: "POST",
    body: link ? JSON.stringify({ url: picture.trim() }) : picture,
    // A file's own type isn't trusted there, and a JSON file isn't a link.
    headers: { "Content-Type": link ? "application/json" : "application/octet-stream" },
  }).catch(() => undefined);
  const answer = AnswerSchema.safeParse(await response?.json().catch(() => undefined));
  if (!answer.success) {
    throw new Error("That picture couldn’t be sent. Try again.");
  }
  if ("error" in answer.data) {
    throw new Error(answer.data.error);
  }
  return answer.data.picture;
}
