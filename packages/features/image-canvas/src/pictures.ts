import { z } from "zod";

/** The feature's name, and so the path its room and its pictures are under. */
export const NAME = "image-canvas";

/** A picture: a default's slug, or the SHA-256 of an added one's bytes, in hex. */
export type PictureId = string;

/** The pictures every session has. The repo holds only their links; the Worker fetches each once and keeps it. */
export const DEFAULT_PICTURES: ReadonlyArray<{ id: PictureId; name: string; url: string }> = [
  {
    id: "feelings",
    name: "Feelings",
    url: "https://upliftkids.org/wp-content/uploads/2022/04/Screen-Shot-2022-04-28-at-8.53.00-AM.png",
  },
  {
    id: "quadrants",
    name: "Quadrants",
    url: "https://helpingwithmath.com/wp-content/uploads/2022/12/image-2.png",
  },
  {
    id: "values",
    name: "Values",
    url: "https://images.squarespace-cdn.com/content/v1/5e8cca3f54b123010e2d5787/1638312025516-N24QWFTNAC7F0FT3KKUQ/Schwartz-Model-v4-Copyright.png",
  },
  {
    id: "science",
    name: "Map of science",
    url: "https://pbs.twimg.com/media/DY_tjS0WsAADhmT.jpg",
  },
];

export const defaultPicture = (id: PictureId) =>
  DEFAULT_PICTURES.find((picture) => picture.id === id);

export const AddedPictureSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const PictureIdSchema = z.union([
  z.enum(DEFAULT_PICTURES.map(({ id }) => id)),
  AddedPictureSchema,
]);

/** Where `session`'s pictures are added, and each is under. */
export const picturesPath = (session: string) => `/agents/${NAME}/${session}/pictures`;

export const picturePath = (session: string, id: PictureId) => `${picturesPath(session)}/${id}`;
