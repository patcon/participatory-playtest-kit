import type { PlayerEvents, PortState } from "./controller.ts";

/** The part of YouTube's iframe API used here: https://developers.google.com/youtube/iframe_api_reference */
interface YouTubePlayer {
  cueVideoById(video: { videoId: string; startSeconds: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number | undefined;
  getDuration(): number | undefined;
  /** Undocumented, so they may go: only these turn captions on and off while a video plays. */
  loadModule?(module: "captions"): void;
  unloadModule?(module: "captions"): void;
  destroy(): void;
}

interface YouTubeApi {
  Player?: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width: string;
      height: string;
      playerVars: Record<string, number>;
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onAutoplayBlocked: () => void;
        onError: (event: { data: number }) => void;
      };
    },
  ) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const STATES = new Map<number, PortState>([
  [-1, "unstarted"],
  [0, "ended"],
  [1, "playing"],
  [2, "paused"],
  [3, "buffering"],
  [5, "cued"],
]);

/**
 * No controls, as the room has its own, and no keys, as they'd fight it. Captions are on, whatever this
 * browser prefers, as otherwise they can't be turned on later.
 */
const PLAYER_VARS = { cc_load_policy: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0 };

/** YouTube's error for a fault in its player. The others are about the video, and stay true of it. */
const PLAYER_BROKE = 5;

type PlayerClass = NonNullable<YouTubeApi["Player"]>;

let loading: Promise<PlayerClass> | undefined;

/** YouTube's player, its script loaded once a page. One that fails to load is tried again the next time. */
function loadPlayer(): Promise<PlayerClass> {
  loading ??= new Promise<PlayerClass>((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT.Player);
      return;
    }
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT?.Player) {
        resolve(window.YT.Player);
      }
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.addEventListener("error", () => {
      loading = undefined;
      script.remove();
      reject(new Error("YouTube's player didn't load."));
    });
    document.head.append(script);
  });
  return loading;
}

/**
 * Puts a YouTube player in `host`, filling it, and tells `events` what it does. `playerVars` are the room's own
 * unless given: https://developers.google.com/youtube/player_parameters. Returns what takes it
 * out again, which can be before the player has loaded.
 */
export function openPlayer(
  host: HTMLElement,
  videoId: string,
  { ready, state, blocked, broke, failed }: PlayerEvents,
  playerVars: Record<string, number> = PLAYER_VARS,
): () => void {
  let closed = false;
  let player: YouTubePlayer | undefined;

  const open = (Player: PlayerClass) => {
    if (closed) {
      return;
    }
    // YouTube replaces the element it's given, so it gets one that React didn't make.
    const place = document.createElement("div");
    host.append(place);
    const opened = new Player(place, {
      videoId,
      width: "100%",
      height: "100%",
      playerVars,
      events: {
        onReady: () =>
          ready({
            cue: (id, startSeconds) => opened.cueVideoById({ videoId: id, startSeconds }),
            play: () => opened.playVideo(),
            pause: () => opened.pauseVideo(),
            seek: (seconds) => opened.seekTo(seconds, true),
            captions: (on) =>
              on ? opened.loadModule?.("captions") : opened.unloadModule?.("captions"),
            speed: (times) => opened.setPlaybackRate(times),
            time: () => opened.getCurrentTime() ?? 0,
            duration: () => opened.getDuration() ?? 0,
          }),
        onStateChange: ({ data }) => {
          const next = STATES.get(data);
          if (next) {
            state(next);
          }
        },
        onAutoplayBlocked: blocked,
        onError: ({ data }) => (data === PLAYER_BROKE ? broke() : failed()),
      },
    });
    player = opened;
  };

  loadPlayer().then(open, () => {
    if (!closed) {
      failed();
    }
  });

  return () => {
    closed = true;
    player?.destroy();
    host.replaceChildren();
  };
}
