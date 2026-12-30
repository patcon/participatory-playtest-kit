import type { PlayerReport, PlayerStatus } from "./report.ts";

/** The part of a loaded YouTube player that the controller uses. */
export interface PlayerPort {
  /** Loads a video at a time without playing it. `cued` follows. */
  cue(videoId: string, seconds: number): void;
  play(): void;
  pause(): void;
  /** Paused, it stays paused, and `time` says the old time until it plays. Not yet played, or ended, it plays. */
  seek(seconds: number): void;
  /** Turned off, they come back each time it plays. */
  captions(on: boolean): void;
  /** How many times its own speed the video plays at. `cue` puts it back to 1. */
  speed(times: number): void;
  time(): number;
  /** 0 until the video is cued. */
  duration(): number;
}

/** What YouTube says its player is doing. */
export type PortState = "unstarted" | "cued" | "playing" | "paused" | "buffering" | "ended";

/** What the player tells the controller. */
export interface PlayerEvents {
  ready: (port: PlayerPort) => void;
  state: (state: PortState) => void;
  /** The browser wouldn't let it play: the page hasn't been clicked. */
  blocked: () => void;
  /** The player broke down, which says nothing about the video: loading it again can work. */
  broke: () => void;
  /** YouTube won't play this video here. */
  failed: () => void;
}

/** What the player is to do. */
export interface Wanted {
  videoId: string;
  /** Every jump so far, in seconds, added up. */
  jumped: number;
  captions: boolean;
  speed: number;
  playing: boolean;
}

export interface Controller {
  events: PlayerEvents;
  /** Has the player do as `wanted` says from now on, jumping by what's been added to `jumped` since the last. */
  follow(wanted: Wanted): void;
  /** Tries again after `blocked`. For a click, which is what lets it. */
  start(): void;
  dispose(): void;
}

/** How long it must play after a jump before its own time is believed over the jump's. */
const SETTLE_MS = 1000;
/** How long after it breaks down the video is loaded again. */
const RELOAD_MS = 1000;
/** How often its time is looked at, to report each second as it comes. */
const POLL_MS = 250;
/** What a video that's under way is doing: a jump leaves it playing or paused, as it was. */
const STARTED: ReadonlySet<PlayerStatus> = new Set(["playing", "paused", "buffering"]);
/** Nearer the end than this, a video that's just been loaded has ended: playing it could start it over. */
const END_S = 1;

/**
 * Keeps a YouTube player doing what's wanted, and reports what it's doing on every change, and each
 * second while it plays. It starts `wanted.videoId` at `startAt`, and takes `wanted.jumped` as already
 * done. A player that stops or starts by itself, as one does when its video is clicked, is put back,
 * but never one that's buffering, blocked, failed or ended. One that breaks down loads the video again
 * where it was.
 */
export function createController({
  wanted,
  startAt,
  onReport,
}: {
  wanted: Wanted;
  startAt: number;
  onReport: (report: PlayerReport) => void;
}): Controller {
  let { videoId, jumped, captions, speed, playing } = wanted;
  let port: PlayerPort | undefined;
  let status: PlayerStatus = "loading";
  /** Where the video is meant to be, from when it's loaded or jumped until it has played for a while; the player's own time isn't to be believed before. */
  let target: number | null = startAt;
  /** Whether it's been jumped while still, before its first play or after its end: the player hasn't been told, and is once it's to play. */
  let moved = false;
  let settling: ReturnType<typeof setTimeout> | undefined;
  let reloading: ReturnType<typeof setTimeout> | undefined;
  /** The last time it was at, as a player that breaks down forgets. */
  let reached = startAt;
  let reported = "";

  const duration = () => port?.duration() ?? 0;
  const position = () => target ?? (status === "ended" ? duration() : (port?.time() ?? 0));

  const report = () => {
    if (status !== "loading" && status !== "failed") {
      reached = position();
    }
    const next: PlayerReport =
      status === "loading" || status === "failed"
        ? { status, videoId }
        : {
            status,
            videoId,
            seconds: Math.floor(reached),
            duration: Math.floor(duration()),
          };
    const text = JSON.stringify(next);
    if (text !== reported) {
      reported = text;
      onReport(next);
    }
  };

  const settle = () => {
    clearTimeout(settling);
    if (status === "playing" && target !== null) {
      settling = setTimeout(() => {
        target = null;
        report();
      }, SETTLE_MS);
    }
  };

  const play = () => {
    if (moved) {
      port?.seek(position());
    }
    // As well as the jump, which doesn't start a player that's been blocked.
    port?.play();
  };

  /** Puts the player back to what's wanted, if it can be. */
  const converge = () => {
    if (playing && (status === "cued" || status === "paused")) {
      play();
    } else if (!playing && status === "playing") {
      port?.pause();
    }
  };

  const enter = (next: PlayerStatus) => {
    status = next;
    if (status === "cued") {
      port?.speed(speed);
    }
    if (status === "playing" || status === "paused") {
      moved = false;
    }
    if (status === "playing" && !captions) {
      port?.captions(false);
    }
    settle();
    converge();
    report();
  };

  const load = (seconds: number) => {
    clearTimeout(reloading);
    target = seconds;
    moved = false;
    port?.cue(videoId, seconds);
    enter("loading");
  };

  /** Jumps a loaded video that's still. Loading it again at `to` would lose its time and length meanwhile, and flash its picture. */
  const move = (to: number) => {
    const ended = duration() - to < END_S;
    target = ended ? null : to;
    moved = !ended;
    enter(ended ? "ended" : status === "ended" ? "cued" : status);
  };

  const jump = (by: number) => {
    if (by === 0 || status === "failed") {
      return;
    }
    const from = position();
    // Unknown while loading, when the player may still have the last video's.
    const end = (status !== "loading" && duration()) || Infinity;
    const to = Math.max(0, Math.min(end, from + by));
    if (to === from) {
      return;
    }
    if (STARTED.has(status)) {
      target = to;
      port?.seek(to);
      settle();
      report();
    } else if (status === "loading") {
      load(to);
    } else {
      move(to);
    }
  };

  const onState = (state: PortState) => {
    if (state === "cued") {
      const left = duration() - position();
      if (duration() > 0 && left < END_S) {
        target = null;
        enter("ended");
      } else {
        enter("cued");
      }
      return;
    }
    // Until it's cued, what it says is about the video before.
    if (state === "unstarted" || status === "loading" || status === "failed") {
      return;
    }
    if (state === "ended") {
      target = null;
    }
    enter(state);
  };

  const start = () => {
    if (status === "blocked") {
      enter("cued");
    }
  };

  const polling = setInterval(report, POLL_MS);
  report();
  return {
    events: {
      ready: (next) => {
        port = next;
        if (status === "loading") {
          port.cue(videoId, position());
        }
      },
      state: onState,
      blocked: () => {
        if (status !== "loading" && status !== "failed") {
          enter("blocked");
        }
      },
      broke: () => {
        if (status === "failed") {
          return;
        }
        target ??= reached;
        enter("loading");
        clearTimeout(reloading);
        reloading = setTimeout(() => load(position()), RELOAD_MS);
      },
      failed: () => enter("failed"),
    },
    follow: (next) => {
      const by = next.jumped - jumped;
      const paced = next.speed !== speed;
      const captioned = next.captions !== captions;
      const another = next.videoId !== videoId;
      ({ videoId, jumped, captions, speed, playing } = next);
      if (paced) {
        port?.speed(speed);
      }
      if (captioned) {
        port?.captions(captions);
      }
      if (another) {
        load(0);
        return;
      }
      jump(by);
      if (playing && status === "blocked") {
        start();
      } else {
        converge();
      }
    },
    start,
    dispose: () => {
      clearInterval(polling);
      clearTimeout(settling);
      clearTimeout(reloading);
    },
  };
}
