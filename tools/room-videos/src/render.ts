import type { SoundKind } from "@workspace/seat-map/scrub";
import { channelsOf, hear, looped, wavOf } from "./sound.ts";
import { LOOP_FROM, PARTS, SECONDS, litAt } from "./story.ts";
import { SWEEP_SECONDS } from "./thumb.ts";

const FPS = 30;
/** The loop is made with each, and the first has the plain name: chimes, which blend however many ring, and leave a trail. */
const SOUNDS: Array<SoundKind> = ["chimes", "birds", "glass", "drops", "crickets", "wind"];
/** What the whole film is made with, one of each. */
const FILM_SOUNDS = SOUNDS.slice(0, 2);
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
  /** Goes to black at the end. */
  fades?: boolean;
}

async function cut({ name, from, to, sound = "", fades = false }: Cut) {
  const first = Math.round(from * FPS);
  const count = Math.round(to * FPS) - first;
  const query = { fps: FPS, first, count, sound, fade: fades ? 1 : 0 };
  const search = Object.entries(query).map(([key, value]) => `${key}=${value}`);
  await post(`/render/video/${name}?${search.join("&")}`);
}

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
    say(`Rendering ${frame + 1} of ${frames}`);
  }
}

/** Makes the sounds, and the videos from them and the frames already sent. */
export async function renderVideos(say: (status: string) => void) {
  for (const [i, kind] of FILM_SOUNDS.entries()) {
    say(`Making the film with ${kind}`);
    // One at a time, as each is a lot of work.
    const film = await hear(kind, SECONDS, litAt);
    const sound = `film${kind}`;
    await post(`/render/sound/${sound}`, wavOf(channelsOf(film)));
    const name = i === 0 ? "seat-mapping" : `seat-mapping-${kind}`;
    await cut({ name, from: 0, to: SECONDS, sound, fades: true });
  }

  const [mapping, spreading, scrubbing] = PARTS;
  await cut(mapping);
  await cut(spreading);
  for (const [i, kind] of SOUNDS.entries()) {
    say(`Making ${kind}`);
    // One at a time, as each is a lot of work.
    const sweep = await hear(kind, SWEEP_SECONDS + RINGING_S, (now) =>
      litAt(now < SWEEP_SECONDS ? LOOP_FROM + now : 0),
    );
    await post(`/render/sound/${kind}`, wavOf(looped(channelsOf(sweep), SWEEP_SECONDS)));
    const name = i === 0 ? scrubbing.name : `${scrubbing.name}-${kind}`;
    await cut({ ...scrubbing, name, sound: kind });
  }
}
