import { z } from "zod";
import { AddedPictureSchema, defaultPicture, picturesPath } from "./pictures.ts";
import type { PictureId } from "./pictures.ts";

/** The largest picture kept, whatever its origin. */
const MAX_BYTES = 10 * 1024 * 1024;
/** How long another site has to hand a picture over, all of it. */
const FETCH_MS = 10_000;
/** Pictures' types, each known by the bytes it starts with, here as characters. */
const TYPES = [
  { type: "image/png", starts: (bytes: string) => bytes.startsWith("\u0089PNG\r\n\u001A\n") },
  { type: "image/jpeg", starts: (bytes: string) => bytes.startsWith("\u00FF\u00D8\u00FF") },
  // Its length is between the two.
  {
    type: "image/webp",
    starts: (bytes: string) => bytes.startsWith("RIFF") && bytes.startsWith("WEBP", 8),
  },
  {
    type: "image/gif",
    starts: (bytes: string) => bytes.startsWith("GIF87a") || bytes.startsWith("GIF89a"),
  },
];

const LinkSchema = z.object({ url: z.url({ protocol: /^https$/ }) });

const ROUTE = new RegExp(`^${picturesPath("([^/]+)")}(?:/([^/]+))?$`);

/** Gets a picture from another site: `fetch`, or a test's stand-in. */
export type FetchSource = (url: string, init: RequestInit) => Promise<Response>;

interface Picture {
  bytes: ArrayBuffer;
  type: string;
}

/** Why a picture isn't taken: the response's status, and words for the emcee. */
interface Refusal {
  status: number;
  refused: string;
}

/** The picture in `body`, checked the same whatever its origin: by its own bytes, never by what it's said to be. */
async function readPicture(body: ReadableStream<Uint8Array> | null): Promise<Picture | Refusal> {
  const chunks: Array<Uint8Array> = [];
  let size = 0;
  for await (const chunk of body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) {
      return { status: 413, refused: "That picture is over 10 MB. Try a smaller one." };
    }
    chunks.push(chunk);
  }
  const bytes = await new Blob(chunks).arrayBuffer();
  const start = String.fromCharCode(...new Uint8Array(bytes.slice(0, 12)));
  const type = TYPES.find((known) => known.starts(start))?.type;
  return type === undefined
    ? { status: 415, refused: "That isn’t a PNG, JPEG, WebP or GIF picture." }
    : { bytes, type };
}

async function fetchPicture(url: string, fetchSource: FetchSource): Promise<Picture | Refusal> {
  const instead = "Copy the picture itself and paste it here instead.";
  try {
    const response = await fetchSource(url, {
      // Only what's kept, as some sites send a newer type to whoever takes anything.
      headers: { Accept: TYPES.map(({ type }) => type).join(", ") },
      signal: AbortSignal.timeout(FETCH_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      const refused = `That site refused to hand it over (${response.status}). ${instead}`;
      return { status: 502, refused };
    }
    return await readPicture(response.body);
  } catch (error) {
    console.error("image-canvas: no answer from a picture's site", error);
    return { status: 502, refused: `That site didn’t answer. ${instead}` };
  }
}

const put = (bucket: R2Bucket, key: string, { bytes, type }: Picture) =>
  bucket.put(key, bytes, { httpMetadata: { contentType: type } });

const addedKey = (session: string, id: PictureId) => `sessions/${session}/${id}`;

/** A picture's response: the type its bytes were found to be, and nothing in it may run, even opened by itself. */
function serve(body: BodyInit, type: string | undefined, cache: string): Response {
  return new Response(body, {
    headers: {
      "Cache-Control": cache,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Type": type ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function problem(status: number, message: string): Response {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

/** A default, from the bucket, or from its own site the first time. Kept by its link, so a changed link is a new picture. */
async function serveDefault(
  url: string,
  bucket: R2Bucket,
  fetchSource: FetchSource,
): Promise<Response> {
  const cache = "public, max-age=3600";
  const key = `defaults/${url}`;
  const kept = await bucket.get(key);
  if (kept) {
    return serve(kept.body, kept.httpMetadata?.contentType, cache);
  }
  const picture = await fetchPicture(url, fetchSource);
  if ("refused" in picture) {
    console.error(`image-canvas: no picture from ${url}`, picture.refused);
    return problem(502, "That picture’s site didn’t give it.");
  }
  // R2 refuses writes to one key that come too close together, as two first loads' do. Either will do.
  await put(bucket, key, picture).catch((error: unknown) =>
    console.error("image-canvas: a default wasn't kept", error),
  );
  return serve(picture.bytes, picture.type, cache);
}

async function serveAdded(session: string, id: PictureId, bucket: R2Bucket): Promise<Response> {
  const kept = AddedPictureSchema.safeParse(id).success
    ? await bucket.get(addedKey(session, id))
    : null;
  return kept
    ? serve(kept.body, kept.httpMetadata?.contentType, "public, max-age=31536000, immutable")
    : problem(404, "There’s no such picture here.");
}

/** The picture a request to add one holds: its own body, or where its JSON's link leads. */
async function takePicture(request: Request, fetchSource: FetchSource): Promise<Picture | Refusal> {
  if (request.headers.get("Content-Type")?.startsWith("application/json") !== true) {
    return readPicture(request.body);
  }
  const link = LinkSchema.safeParse(await request.json().catch(() => null));
  if (!link.success) {
    return { status: 400, refused: "Give a picture’s full link, starting with https://." };
  }
  return fetchPicture(link.data.url, fetchSource);
}

async function addPicture(
  request: Request,
  session: string,
  bucket: R2Bucket,
  fetchSource: FetchSource,
): Promise<Response> {
  try {
    const picture = await takePicture(request, fetchSource);
    if ("refused" in picture) {
      return problem(picture.status, picture.refused);
    }
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", picture.bytes));
    const id = Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
    await put(bucket, addedKey(session, id), picture);
    return Response.json({ picture: id });
  } catch (error) {
    console.error("image-canvas: a picture wasn't kept", error);
    return problem(500, "That picture couldn’t be kept. Try again.");
  }
}

/**
 * Serves and adds a session's pictures, kept in `bucket`, or returns null when the path isn't
 * theirs. A Worker tries it before `routeRoom`, whose paths these are under.
 */
export function routePictures(
  request: Request,
  bucket: R2Bucket,
  fetchSource: FetchSource = fetch,
): Promise<Response> | null {
  const route = ROUTE.exec(new URL(request.url).pathname);
  if (!route) {
    return null;
  }
  const [, session = "", id] = route;
  if (request.method !== (id === undefined ? "POST" : "GET")) {
    return Promise.resolve(problem(405, "Pictures are added with POST and read with GET."));
  }
  if (id === undefined) {
    return addPicture(request, session, bucket, fetchSource);
  }
  const known = defaultPicture(id);
  return known ? serveDefault(known.url, bucket, fetchSource) : serveAdded(session, id, bucket);
}
