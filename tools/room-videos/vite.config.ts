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
const VIDEO = /^\/render\/video\/([\w-]+)\?fps=(\d+)&first=(\d+)&count=(\d+)$/;

async function saveFrame(request: IncomingMessage, frame: string) {
  if (Number(frame) === 0) {
    await rm(OUT, { recursive: true, force: true });
    await mkdir(FRAMES, { recursive: true });
  }
  await writeFile(resolve(FRAMES, `${frame.padStart(5, "0")}.png`), await buffer(request));
}

/** Makes a video of `count` frames from `first` on. */
async function makeVideo(name: string, fps: string, first: string, count: string) {
  const input = `-y -loglevel error -framerate ${fps} -start_number ${first} -i`.split(" ");
  const colours = "-colorspace bt709 -color_primaries bt709 -color_trc bt709".split(" ");
  const encoding = "-c:v libx264 -preset slow -crf 16 -movflags +faststart".split(" ");
  await promisify(execFile)("ffmpeg", [
    ...input,
    resolve(FRAMES, "%05d.png"),
    "-frames:v",
    count,
    "-vf",
    "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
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
  const video = VIDEO.exec(url);
  return video ? makeVideo(video[1], video[2], video[3], video[4]) : undefined;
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
