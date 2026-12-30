import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { dirname, resolve } from "node:path";
import { buffer, text } from "node:stream/consumers";
import { promisify } from "node:util";
import type { Plugin } from "vite-plus";
import { defineConfig } from "vite-plus";
import { phoneLink } from "./scripts/phoneLink.ts";

const OUT = resolve(import.meta.dirname, "out");
const TAKES = resolve(import.meta.dirname, "takes");
/** Only `scripts/render.ts` listens to this. */
const STATUS = /^\/render\/status\?/;
const TAKE = /^\/takes\/([a-z-]+)\/(\d+)$/;
const FRAME = /^\/render\/frame\/([a-z-]+)\/(\d+)$/;
const SOUND = /^\/render\/sound\/([a-z-]+)\/([a-z]+)$/;
const VIDEO =
  /^\/render\/video\/([a-z-]+)\/([\w-]+)\?fps=(\d+)&first=(\d+)&count=(\d+)&sound=([a-z]*)&start=([\d.]+)&fade=(none|sound|all)$/;
/** How long the whole fades for, and the sound alone. */
const FADE_S = { none: 0, sound: 0.3, all: 1 };

const framesOf = (film: string) => resolve(OUT, "frames", film);
const soundFile = (film: string, name: string) => resolve(OUT, "sounds", film, `${name}.wav`);

/** Keeps what `takes.html` was shown, by what it asked and when. */
async function saveTake(request: IncomingMessage, ask: string, when: string) {
  await mkdir(TAKES, { recursive: true });
  await writeFile(resolve(TAKES, `${ask}-${when}.json`), await buffer(request));
}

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

/** Makes a video of `count` frames from `first` on, with a sound if it's named, from `start` in it, and the fade it names. */
async function makeVideo(video: ReadonlyArray<string>) {
  const [film, name, fps, first, count, sound, start] = video;
  const fade = video[7] === "all" || video[7] === "sound" ? video[7] : "none";
  const seconds = Number(count) / Number(fps);
  const input = `-y -loglevel error -framerate ${fps} -start_number ${first} -i`.split(" ");
  const colours = "-colorspace bt709 -color_primaries bt709 -color_trc bt709".split(" ");
  const encoding = "-c:v libx264 -preset slow -crf 16 -movflags +faststart".split(" ");
  const fading = `=t=out:st=${seconds - FADE_S[fade]}:d=${FADE_S[fade]}`;
  const picture = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";
  await promisify(execFile)("ffmpeg", [
    ...input,
    resolve(framesOf(film), "%05d.png"),
    ...(sound ? ["-ss", start, "-i", soundFile(film, sound), "-c:a", "aac", "-b:a", "256k"] : []),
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
  const take = TAKE.exec(url);
  if (take) {
    return saveTake(request, take[1], take[2]);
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
    const phone = phoneLink(server);
    /** What a request for the phone's link asks, if it's that. */
    const link = (request: IncomingMessage): Promise<string | void> | undefined => {
      if (request.url === "/takes/phone") {
        return phone.open();
      }
      return request.url === "/takes/shown" ? text(request).then(phone.tell) : undefined;
    };
    server.middlewares.use((request, response, next) => {
      const work = request.method === "POST" ? (link(request) ?? handle(request)) : undefined;
      if (!work) {
        next();
        return;
      }
      void (async () => {
        try {
          response.write((await work) ?? "");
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
  run: {
    tasks: {
      render: { command: "vpx scripts/render.ts seat-mapping", cache: false },
      "render-watch-party": { command: "vpx scripts/render.ts watch-party", cache: false },
      footage: { command: "vpx scripts/footage.ts", cache: false },
    },
  },
  server: { host: "127.0.0.1", port: 5199, strictPort: true },
});
