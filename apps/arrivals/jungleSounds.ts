import type { SoundBuild } from "./buildSounds.ts";

/**
 * The jungle's audio files (public/sounds/jungle): fetched from Wikimedia Commons the first time,
 * then about a second when they're already up to date. Needs curl and ffmpeg.
 */
export const jungleSounds: SoundBuild = {
  name: "the jungle's sounds",
  script: "scripts/jungle/build.py",
};
