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
const FRAME = /^\/render\/frame\/(\d+)$/;
const SOUND = /^\/render\/sound\/([a-z]+)$/;
const VIDEO =
  /^\/render\/video\/([\w-]+)\?fps=(\d+)&first=(\d+)&count=(\d+)&sound=([a-z]*)&fade=([01])$/;
const FADE_S = 1;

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

/** Makes a video of `count` frames from `first` on, with a sound if it's named, and fading to black at the end if `fade` is 1. */
async function makeVideo(video: ReadonlyArray<string>) {
  const [name, fps, first, count, sound, fade] = video;
  const seconds = Number(count) / Number(fps);
  const input = `-y -loglevel error -framerate ${fps} -start_number ${first} -i`.split(" ");
  const colours = "-colorspace bt709 -color_primaries bt709 -color_trc bt709".split(" ");
  const encoding = "-c:v libx264 -preset slow -crf 16 -movflags +faststart".split(" ");
  const fading = `=t=out:st=${seconds - FADE_S}:d=${FADE_S}`;
  const picture = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";
  await promisify(execFile)("ffmpeg", [
    ...input,
    resolve(FRAMES, "%05d.png"),
    ...(sound ? ["-i", soundFile(sound), "-c:a", "aac", "-b:a", "256k"] : []),
    ...(sound && fade === "1" ? ["-af", `afade${fading}`] : []),
    "-t",
    String(seconds),
    "-vf",
    fade === "1" ? `${picture},fade${fading}` : picture,
    ...colours,
    ...encoding,
    resolve(OUT, `${name}.mp4`),
  ]);
}

/** Does what a request asks, if it's one of the renderer's. */
function handle(request: IncomingMessage): Promise<void> | undefined {
  const url = request.url ?? "";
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
  server: { host: "127.0.0.1", port: 5199, strictPort: true },
});
