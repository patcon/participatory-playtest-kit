import { openPlayer } from "../../../packages/features/valence-watch-party/src/player/youtube.ts";
import type { PlayerPort } from "../../../packages/features/valence-watch-party/src/player/controller.ts";

/** YouTube's own controls and keys, as whoever's recording goes about the video as they like. */
const PLAYER_VARS = { playsinline: 1, rel: 0 };
/** What stops a video playing: the browser, until its page is clicked, or YouTube. */
export type Trouble = "blocked" | "failed";

/** Its time is only told now and then, so it's worked out from the last it told, for up to this long. */
const TOLD_S = 1;

/** The video that's open, if one is, and its time. */
function createVideo() {
  let port: PlayerPort | undefined;
  let playing = false;
  let told = { time: 0, when: 0 };
  /** What to do once it plays. */
  let onPlaying: (() => void) | undefined;

  /** Its time at `when`, by the page's clock in ms, or undefined with no video. */
  function timeAt(when: number): number | undefined {
    if (!port) {
      return undefined;
    }
    const time = port.time();
    if (time !== told.time) {
      told = { time, when: performance.now() };
    }
    const since = playing ? (when - told.when) / 1000 : 0;
    return Math.max(0, told.time + Math.min(since, TOLD_S));
  }

  return {
    timeAt,
    /** Opens one in `host`, and gives what closes it. */
    open: (host: HTMLElement, videoId: string, onTrouble: (trouble: Trouble | null) => void) => {
      const close = openPlayer(
        host,
        videoId,
        {
          ready: (opened) => {
            port = opened;
          },
          state: (state) => {
            playing = state === "playing";
            told = { time: port?.time() ?? 0, when: performance.now() };
            if (playing) {
              onTrouble(null);
              onPlaying?.();
              onPlaying = undefined;
            }
          },
          blocked: () => onTrouble("blocked"),
          broke: () => onTrouble("failed"),
          failed: () => onTrouble("failed"),
        },
        PLAYER_VARS,
      );
      return () => {
        close();
        port = undefined;
        playing = false;
        onPlaying = undefined;
      };
    },
    play: () => port?.play(),
    pause: () => {
      onPlaying = undefined;
      port?.pause();
    },
    /** Goes to a time and plays from it, and says when it does. With no video, that's at once. */
    playFrom: (seconds: number | undefined, then?: () => void) => {
      if (!port || seconds === undefined) {
        then?.();
        return;
      }
      onPlaying = then;
      // Playing already, it might not say so again.
      port.pause();
      port.seek(seconds);
      port.play();
    },
  };
}

export const video = createVideo();
