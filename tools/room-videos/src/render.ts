import type { Film } from "./film.ts";
import { channelsOf, wavOf } from "./sound.ts";
import { frameStatus } from "./status.ts";

const FPS = 30;

async function post(path: string, body?: Blob) {
  const response = await fetch(path, { method: "POST", body });
  if (!response.ok) {
    throw new Error(`${path}: ${response.status} ${await response.text()}`);
  }
}

interface Cut {
  /** Whose frames and sounds. */
  film: string;
  name: string;
  from: number;
  to: number;
  sound?: string;
  /** Where in the sound to start, in seconds. */
  soundFrom?: number;
  /** What fades out at the end: the sound, or the picture too. */
  fade?: "none" | "sound" | "all";
  /** How loud to make the sound, in LUFS: as it is without. */
  loudness?: number;
}

/** Makes a video from the frames and sounds already sent. */
export async function cut(video: Cut) {
  const { film, name, from, to, sound = "", soundFrom = 0, fade = "none", loudness = "" } = video;
  const first = Math.round(from * FPS);
  const count = Math.round(to * FPS) - first;
  const query = { fps: FPS, first, count, sound, start: soundFrom, fade, loudness };
  const search = Object.entries(query).map(([key, value]) => `${key}=${value}`);
  await post(`/render/video/${film}/${name}?${search.join("&")}`);
}

/** Keeps a film's sound, by its name, to cut videos with. */
export const keepSound = (film: string, name: string, channels: ReadonlyArray<Float32Array>) =>
  post(`/render/sound/${film}/${name}`, wavOf(channels));

/** Makes the one video of a film that's cut from nothing, with all its sound. */
export const makeWhole =
  ({ name, seconds, hear }: Pick<Film, "name" | "seconds" | "hear">): Film["makeVideos"] =>
  async (say) => {
    say("Making the film");
    await keepSound(name, "film", channelsOf(await hear()));
    await cut({ film: name, name, from: 0, to: seconds, sound: "film" });
  };

/** Sends every frame to the dev server. Slow frames can't make the video stutter. */
export async function renderFrames(
  canvas: HTMLCanvasElement,
  { name, seconds, ready }: Film,
  draw: (seconds: number) => void,
  say: (status: string) => void,
) {
  const frames = Math.round(seconds * FPS);
  for (let frame = 0; frame < frames; frame++) {
    await ready?.(frame / FPS);
    draw(frame / FPS);
    // One at a time, as each is read off the one canvas.
    const png = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve);
    });
    await post(`/render/frame/${name}/${frame}`, png!);
    say(frameStatus(frame + 1, frames));
  }
}
