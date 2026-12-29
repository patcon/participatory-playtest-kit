import type { SoundKind } from "@workspace/seat-map/scrub";
import { channelsOf, hear, looped, wavOf } from "./sound.ts";
import { frameStatus } from "./status.ts";
import { LINKED_AT, LOOP_FROM, PARTS, SECONDS, litAt } from "./story.ts";
import { SWEEP_SECONDS } from "./thumb.ts";

const FPS = 30;
/** The film's, and the loop's with the plain name. */
const SOUND: SoundKind = "crickets";
/** The loop is made with each of these too, to compare. */
const OTHERS: Array<SoundKind> = ["chimes", "birds", "glass", "drops", "wind"];
/** Longer than any sound rings on. */
const RINGING_S = 4;

async function post(path: string, body?: Blob) {
  const response = await fetch(path, { method: "POST", body });
  if (!response.ok) {
    throw new Error(`${path}: ${response.status} ${await response.text()}`);
  }
}

interface Cut {
  name: string;
  from: number;
  to: number;
  sound?: string;
  /** Where in the sound to start, in seconds. */
  soundFrom?: number;
  /** What fades out at the end: the sound, or the picture too. */
  fade?: "none" | "sound" | "all";
}

async function cut({ name, from, to, sound = "", soundFrom = 0, fade = "none" }: Cut) {
  const first = Math.round(from * FPS);
  const count = Math.round(to * FPS) - first;
  const query = { fps: FPS, first, count, sound, start: soundFrom, fade };
  const search = Object.entries(query).map(([key, value]) => `${key}=${value}`);
  await post(`/render/video/${name}?${search.join("&")}`);
}

/** All the film's sound. */
export const hearFilm = () => hear(SOUND, SECONDS, litAt, LINKED_AT);

/** Sends every frame to the dev server. Slow frames can't make the video stutter. */
export async function renderFrames(
  canvas: HTMLCanvasElement,
  draw: (seconds: number) => void,
  say: (status: string) => void,
) {
  const frames = Math.round(SECONDS * FPS);
  for (let frame = 0; frame < frames; frame++) {
    draw(frame / FPS);
    // One at a time, as each is read off the one canvas.
    const png = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve);
    });
    await post(`/render/frame/${frame}`, png!);
    say(frameStatus(frame + 1, frames));
  }
}

/** Makes the sounds, and the videos from them and the frames already sent. */
export async function renderVideos(say: (status: string) => void) {
  say("Making the film");
  const film = await hearFilm();
  await post("/render/sound/film", wavOf(channelsOf(film)));
  await cut({ name: "seat-mapping", from: 0, to: SECONDS, sound: "film", fade: "all" });

  const [scrubbing] = PARTS.slice(-1);
  for (const part of PARTS.slice(0, -1)) {
    await cut({ ...part, sound: "film", soundFrom: part.from, fade: "sound" });
  }
  for (const kind of [SOUND, ...OTHERS]) {
    say(`Making ${kind}`);
    // One at a time, as each is a lot of work.
    const sweep = await hear(kind, SWEEP_SECONDS + RINGING_S, (now) =>
      litAt(now < SWEEP_SECONDS ? LOOP_FROM + now : 0),
    );
    await post(`/render/sound/${kind}`, wavOf(looped(channelsOf(sweep), SWEEP_SECONDS)));
    const name = kind === SOUND ? scrubbing.name : `${scrubbing.name}-${kind}`;
    await cut({ ...scrubbing, name, sound: kind });
  }
}
