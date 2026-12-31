import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { link, mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { dirname, resolve } from "node:path";
import { buffer } from "node:stream/consumers";
import { promisify } from "node:util";
import { arrivalsAssets } from "@workspace/arrivals/vite";
import type { Plugin } from "vite-plus";
import { defineConfig } from "vite-plus";

const OUT = resolve(import.meta.dirname, "out");
/** Every video that another has since taken the place of. */
const PAST = resolve(OUT, "past");
/** Only `scripts/render.ts` listens to this. */
const STATUS = /^\/render\/status\?/;
const FRAME = /^\/render\/frame\/([a-z-]+)\/(\d+)$/;
const SOUND = /^\/render\/sound\/([a-z-]+)\/([a-z-]+)$/;
const VIDEO =
  /^\/render\/video\/([a-z-]+)\/([\w-]+)\?fps=(\d+)&first=(\d+)&count=(\d+)&sound=([a-z-]*)&start=([\d.]+)&fade=(none|sound|all)&loudness=(-?[\d.]*)$/;
/** How long the whole fades for, and the sound alone. */
const FADE_S = { none: 0, sound: 0.3, all: 1 };

const framesOf = (film: string) => resolve(OUT, "frames", film);
const soundFile = (film: string, name: string) => resolve(OUT, "sounds", film, `${name}.wav`);

async function saveSound(request: IncomingMessage, film: string, name: string) {
  await mkdir(dirname(soundFile(film, name)), { recursive: true });
  await writeFile(soundFile(film, name), await buffer(request));
}

async function saveFrame(request: IncomingMessage, film: string, frame: string) {
  if (Number(frame) === 0) {
    await rm(framesOf(film), { recursive: true, force: true });
    await mkdir(framesOf(film), { recursive: true });
  }
  await writeFile(resolve(framesOf(film), `${frame.padStart(5, "0")}.png`), await buffer(request));
}

const run = promisify(execFile);

/** How many dB louder to make a sound for it to be `loudness`, in LUFS, all through. */
async function louder(file: string, loudness: string): Promise<number> {
  const args = ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128", "-f", "null", "-"];
  const { stderr } = await run("ffmpeg", args);
  const summary = stderr.slice(stderr.lastIndexOf("Integrated loudness"));
  return Number(loudness) - Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)![1]);
}

/** When a file was made, to the second, in this computer's time: `20261231-161805`. */
async function madeAt(file: string): Promise<string> {
  const { mtime } = await stat(file);
  const local = new Date(mtime.getTime() - mtime.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replaceAll(/[-:]/g, "").replace("T", "-");
}

/** Gives `file` the name `<past>.mp4` as well, or the first after it, `<past>-2.mp4`, that isn't taken. */
async function linkFree(file: string, past: string, nth = 1): Promise<void> {
  try {
    await link(file, `${past}${nth === 1 ? "" : `-${nth}`}.mp4`);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "EEXIST") {
      await linkFree(file, past, nth + 1);
      return;
    }
    throw error;
  }
}

/** Puts a finished video in `out/`. One there already is kept in `out/past/`, by when it was made. */
async function putOut(made: string, name: string) {
  const video = resolve(OUT, `${name}.mp4`);
  if (existsSync(video)) {
    await mkdir(PAST, { recursive: true });
    await linkFree(video, resolve(PAST, `${name}-${await madeAt(video)}`));
  }
  await rename(made, video);
}

/** Makes a video of `count` frames from `first` on, with a sound if it's named, from `start` in it, the fade it names, and as loud as it says. */
async function makeVideo(video: ReadonlyArray<string>) {
  const [film, name, fps, first, count, sound, start] = video;
  const loudness = video[8];
  const fade = video[7] === "all" || video[7] === "sound" ? video[7] : "none";
  const seconds = Number(count) / Number(fps);
  const input = `-y -loglevel error -framerate ${fps} -start_number ${first} -i`.split(" ");
  const colours = "-colorspace bt709 -color_primaries bt709 -color_trc bt709".split(" ");
  const encoding = "-c:v libx264 -preset slow -crf 16 -movflags +faststart".split(" ");
  const fading = `=t=out:st=${seconds - FADE_S[fade]}:d=${FADE_S[fade]}`;
  const picture = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";
  const filters = [
    ...(sound && fade !== "none" ? [`afade${fading}`] : []),
    ...(loudness ? [`volume=${await louder(soundFile(film, sound), loudness)}dB`] : []),
  ];
  const making = resolve(OUT, `${name}.mp4.part`);
  await run("ffmpeg", [
    ...input,
    resolve(framesOf(film), "%05d.png"),
    ...(sound ? ["-ss", start, "-i", soundFile(film, sound), "-c:a", "aac", "-b:a", "256k"] : []),
    ...(filters.length > 0 ? ["-af", filters.join(",")] : []),
    "-t",
    String(seconds),
    "-vf",
    fade === "all" ? `${picture},fade${fading}` : picture,
    ...colours,
    ...encoding,
    "-f",
    "mp4",
    making,
  ]);
  // Only now, so that whatever's in `out/` always plays, and a failure loses nothing.
  await putOut(making, name);
}

/** Does what a request asks, if it's one of the renderer's. */
function handle(request: IncomingMessage): Promise<void> | undefined {
  const url = request.url ?? "";
  if (STATUS.test(url)) {
    return Promise.resolve();
  }
  const frame = FRAME.exec(url);
  if (frame) {
    return saveFrame(request, frame[1], frame[2]);
  }
  const sound = SOUND.exec(url);
  if (sound) {
    return saveSound(request, sound[1], sound[2]);
  }
  const video = VIDEO.exec(url);
  return video ? makeVideo(video.slice(1)) : undefined;
}

/** Takes the frames from the page, and makes them into videos with ffmpeg. */
const renderer: Plugin = {
  name: "render-video",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const work = request.method === "POST" ? handle(request) : undefined;
      if (!work) {
        next();
        return;
      }
      void (async () => {
        try {
          await work;
        } catch (error) {
          response.statusCode = 500;
          response.write(String(error));
        }
        response.end();
      })();
    });
  },
};

export default defineConfig({
  // Arrivals' too, for the jungle's sounds.
  plugins: [renderer, arrivalsAssets()],
  // Not cached, as its videos would be missing from a replay.
  run: {
    tasks: {
      render: { command: "vpx scripts/render.ts seat-mapping", cache: false },
      "render-watch-party": { command: "vpx scripts/render.ts watch-party", cache: false },
      "render-arrivals": {
        command:
          "vpx scripts/render.ts arrivals-deep-note && vpx scripts/render.ts arrivals-jungle",
        cache: false,
      },
      "render-statements": { command: "vpx scripts/render.ts statements", cache: false },
      footage: { command: "vpx scripts/footage.ts", cache: false },
    },
  },
  server: { host: "127.0.0.1", port: 5199, strictPort: true },
});
