/** The video the room watches, and where its parts are kept once `scripts/footage.ts` has fetched them. */
export const VIDEO = {
  url: "https://www.youtube.com/watch?v=HMycIvbhmCU",
  title: "Traditionalism or Progressivism: What are AMERICAN Values? PODCAST Ep 202",
  seconds: 54 * 60 + 51.5,
  fps: 25,
};

/** The parts the film plays, in seconds: its start, and 20:50 to 21:20, each with a little over. */
export const OPENING = 0;
export const CLIP = { from: 20 * 60 + 50, to: 21 * 60 + 20 };
export const PARTS = [
  { from: OPENING, seconds: 14 },
  { from: CLIP.from, seconds: CLIP.to - CLIP.from + 4 },
];
/** Between them there's only a still this often, in seconds, to pass by as the emcee skips. */
export const STILL_EVERY = 25;

export const stillPath = (still: number) => `footage/stills/${still}.jpg`;
/** The clip as a video, for `takes.html`. */
export const CLIP_PATH = "footage/clip.mp4";
export const soundPath = (from: number) => `footage/sound-${from}.wav`;

/** The still for `at` seconds into the video, by its frame's number there. */
export function stillAt(at: number): number {
  const played = PARTS.some(({ from, seconds }) => at >= from && at < from + seconds);
  const shown = played ? at : Math.floor(at / STILL_EVERY) * STILL_EVERY;
  // A hair over, so a time that's a whole frame isn't rounded down to the one before.
  return Math.floor(shown * VIDEO.fps + 0.001);
}

/** More than are ever wanted at once. */
const KEPT = 90;
const pending = new Map<number, Promise<void>>();
const loaded = new Map<number, ImageBitmap>();
let last: ImageBitmap | undefined;

async function fetched(path: string): Promise<Response> {
  const response = await fetch(`/${path}`);
  // The dev server answers a missing file with its page.
  if (!response.ok || response.headers.get("content-type")?.includes("html")) {
    throw new Error(`No ${path}: run vp run @workspace/room-videos#footage first`);
  }
  return response;
}

async function load(still: number) {
  const response = await fetched(stillPath(still));
  loaded.set(still, await createImageBitmap(await response.blob()));
  for (const old of [...loaded.keys()].slice(0, -KEPT)) {
    loaded.get(old)?.close();
    loaded.delete(old);
    pending.delete(old);
  }
}

/** Has a still ready to be drawn. */
export function loadStill(still: number): Promise<void> {
  const loading = pending.get(still) ?? load(still);
  pending.set(still, loading);
  return loading;
}

/** A still, or while it's loading, the one drawn before it, if that's still kept. */
export function drawnStill(still: number): ImageBitmap | undefined {
  last = loaded.get(still) ?? last;
  // A closed one has no size.
  return last?.width ? last : undefined;
}

export async function loadSound(context: BaseAudioContext, from: number): Promise<AudioBuffer> {
  const response = await fetched(soundPath(from));
  return context.decodeAudioData(await response.arrayBuffer());
}
