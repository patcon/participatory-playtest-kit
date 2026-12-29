import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { resolve } from "node:path";
import { buffer } from "node:stream/consumers";
import { promisify } from "node:util";
import type { Plugin } from "vite-plus";
import { defineConfig } from "vite-plus";

const OUT = resolve(import.meta.dirname, "out");
const FRAMES = resolve(OUT, "frames");
/** Only `scripts/render.ts` listens to this. */
const STATUS = /^\/render\/status\?/;
const FRAME = /^\/render\/frame\/(\d+)$/;
const SOUND = /^\/render\/sound\/([a-z]+)$/;
const VIDEO =
  /^\/render\/video\/([\w-]+)\?fps=(\d+)&first=(\d+)&count=(\d+)&sound=([a-z]*)&start=([\d.]+)&fade=(none|sound|all)$/;
/** How long the whole fades for, and the sound alone. */
const FADE_S = { none: 0, sound: 0.3, all: 1 };

const soundFile = (name: string) => resolve(OUT, "sounds", `${name}.wav`);

async function saveSound(request: IncomingMessage, name: string) {
  await mkdir(resolve(OUT, "sounds"), { recursive: true });
  await writeFile(soundFile(name), await buffer(request));
}

async function saveFrame(request: IncomingMessage, frame: string) {
  if (Number(frame) === 0) {
    await rm(OUT, { recursive: true, force: true });
    await mkdir(FRAMES, { recursive: true });
  }
  await writeFile(resolve(FRAMES, `${frame.padStart(5, "0")}.png`), await buffer(request));
}

/** Makes a video of `count` frames from `first` on, with a sound if it's named, from `start` in it, and the fade it names. */
async function makeVideo(video: ReadonlyArray<string>) {
  const [name, fps, first, count, sound, start] = video;
  const fade = video[6] === "all" || video[6] === "sound" ? video[6] : "none";
  const seconds = Number(count) / Number(fps);
  const input = `-y -loglevel error -framerate ${fps} -start_number ${first} -i`.split(" ");
  const colours = "-colorspace bt709 -color_primaries bt709 -color_trc bt709".split(" ");
  const encoding = "-c:v libx264 -preset slow -crf 16 -movflags +faststart".split(" ");
  const fading = `=t=out:st=${seconds - FADE_S[fade]}:d=${FADE_S[fade]}`;
  const picture = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";
  await promisify(execFile)("ffmpeg", [
    ...input,
    resolve(FRAMES, "%05d.png"),
    ...(sound ? ["-ss", start, "-i", soundFile(sound), "-c:a", "aac", "-b:a", "256k"] : []),
    ...(sound && fade !== "none" ? ["-af", `afade${fading}`] : []),
    "-t",
    String(seconds),
    "-vf",
    fade === "all" ? `${picture},fade${fading}` : picture,
    ...colours,
    ...encoding,
    resolve(OUT, `${name}.mp4`),
  ]);
}

/** Does what a request asks, if it's one of the renderer's. */
function handle(request: IncomingMessage): Promise<void> | undefined {
  const url = request.url ?? "";
  if (STATUS.test(url)) {
    return Promise.resolve();
  }
  const frame = FRAME.exec(url);
  if (frame) {
    return saveFrame(request, frame[1]);
  }
  const sound = SOUND.exec(url);
  if (sound) {
    return saveSound(request, sound[1]);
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
  plugins: [renderer],
  // Not cached, as its videos would be missing from a replay.
  run: { tasks: { render: { command: "vpx scripts/render.ts", cache: false } } },
  server: { host: "127.0.0.1", port: 5199, strictPort: true },
});
