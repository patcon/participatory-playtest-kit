/**
 * Fetches the video the watch party film plays from YouTube, and cuts out the stills and sound it needs,
 * in `footage/`. It's someone else's, so it's ignored by git. Needs `uvx` and `ffmpeg`.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import {
  CLIP,
  CLIP_PATH,
  PARTS,
  STILL_EVERY,
  VIDEO,
  soundPath,
  stillAt,
  stillPath,
} from "../src/watch-party/footage.ts";

const ROOT = resolve(import.meta.dirname, "..");
const WHOLE = resolve(ROOT, "footage/whole.mp4");
/** About as wide as the front is ever drawn. */
const SIZE = "scale=1280:-2";

const run = promisify(execFile);
const say = (words: string) => process.stdout.write(`${words}\n`);
const ffmpeg = (...args: Array<string>) => run("ffmpeg", ["-y", "-loglevel", "error", ...args]);
const from = (seconds: number) => ["-ss", String(seconds), "-i", WHOLE];

await mkdir(resolve(ROOT, "footage"), { recursive: true });
if (!existsSync(WHOLE)) {
  say(`Fetching ${VIDEO.url}`);
  const formats = "bv[height<=720][ext=mp4]+ba[ext=m4a]";
  const to = ["--merge-output-format", "mp4", "-o", WHOLE];
  await run("uvx", ["--from", "yt-dlp[default]", "yt-dlp", "-q", "-f", formats, ...to, VIDEO.url]);
}

const stills = resolve(ROOT, "footage/stills");
await rm(stills, { recursive: true, force: true });
await mkdir(stills, { recursive: true });
for (const part of PARTS) {
  say(`Cutting ${part.seconds} s from ${part.from} s`);
  const length = ["-t", String(part.seconds)];
  // One at a time, as each takes every core.
  await ffmpeg(
    ...from(part.from),
    ...length,
    "-vf",
    SIZE,
    "-q:v",
    "3",
    "-start_number",
    String(stillAt(part.from)),
    resolve(ROOT, "footage/stills/%d.jpg"),
  );
  await ffmpeg(...from(part.from), ...length, "-vn", resolve(ROOT, soundPath(part.from)));
}
say("Cutting the clip");
// A picture every half second that needs no other, so that it goes anywhere in it at once.
const seekable = ["-vf", "scale=960:-2", "-c:v", "libx264", "-crf", "23", "-g", "12"];
const clipLength = ["-t", String(PARTS[1].seconds)];
await ffmpeg(
  ...from(CLIP.from),
  ...clipLength,
  ...seekable,
  "-c:a",
  "aac",
  "-movflags",
  "+faststart",
  resolve(ROOT, CLIP_PATH),
);
say("Cutting the stills between");
for (let at = PARTS[0].seconds; at < CLIP.from; at += STILL_EVERY) {
  const still = stillAt(at);
  const one = ["-frames:v", "1", "-update", "1", "-vf", SIZE, "-q:v", "3"];
  await ffmpeg(...from(still / VIDEO.fps), ...one, resolve(ROOT, stillPath(still)));
}
say("The footage is ready");
