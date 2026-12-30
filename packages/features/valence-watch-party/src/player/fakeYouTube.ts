import type { PlayerEvents, PortState } from "./controller.ts";

/** How long the fake takes over each thing. */
const LAG_MS = 20;

/**
 * A stand-in for YouTube's player that behaves as the real one was measured to in Chrome 159: it won't
 * play before the page is clicked, says the old time after a jump while paused, plays when it's jumped
 * before its first play or after its end, starts over when it's played after the end, has its captions back whenever it
 * plays, and is back at its own speed whenever it's cued. For fake timers.
 */
export function fakeYouTube(videos: Record<string, number>) {
  let events: PlayerEvents | undefined;
  let state: PortState = "unstarted";
  let videoId = "";
  let head = 0;
  /** The time it says while it isn't playing. */
  let said = 0;
  let playedAt = 0;
  let clicked = false;
  /** Whether the browser has refused to let it play, and it hasn't since: a jump doesn't start it then. */
  let refused = false;
  let next: ReturnType<typeof setTimeout> | undefined;
  /** How often it's been told to play. */
  let plays = 0;
  let captions = true;
  let speed = 1;

  const length = () => videos[videoId] ?? 0;
  const now = () => (state === "playing" ? head + ((Date.now() - playedAt) / 1000) * speed : said);
  const later = (run: () => void, ms = LAG_MS) => {
    clearTimeout(next);
    next = setTimeout(run, ms);
  };
  const become = (to: PortState) => {
    if (state === "playing" && to !== "playing") {
      head = now();
      said = head;
    }
    state = to;
    events?.state(to);
  };
  const endLater = () => {
    later(
      () => {
        become("ended");
        head = length();
        said = head;
      },
      ((length() - head) / speed) * 1000,
    );
  };
  const run = () => {
    become("buffering");
    later(() => {
      playedAt = Date.now();
      captions = true;
      refused = false;
      become("playing");
      endLater();
    });
  };
  const play = () => {
    if (!(videoId in videos)) {
      events?.failed();
    } else if (!clicked) {
      become("unstarted");
      become("buffering");
      later(() => {
        become("unstarted");
        refused = true;
        events?.blocked();
      });
    } else if (state !== "playing") {
      head = state === "ended" ? 0 : head;
      run();
    }
  };
  const pause = () => {
    if (state === "playing" || state === "buffering") {
      clearTimeout(next);
      become("paused");
    }
  };

  return {
    /** The player has loaded, and says so. */
    load(to: PlayerEvents) {
      events = to;
      events.ready({
        cue: (id, seconds) => {
          become("unstarted");
          videoId = id;
          speed = 1;
          head = seconds;
          said = seconds;
          later(() => (id in videos ? become("cued") : events?.failed()));
        },
        play: () => {
          plays += 1;
          play();
        },
        pause,
        seek: (seconds) => {
          const still = state === "paused";
          if (state === "playing") {
            become("buffering");
          }
          head = seconds;
          if (!still && clicked && !refused) {
            run();
          }
        },
        captions: (on) => {
          captions = on;
        },
        speed: (times) => {
          const playing = state === "playing";
          head = playing ? now() : head;
          playedAt = Date.now();
          speed = times;
          if (playing) {
            endLater();
          }
        },
        time: now,
        duration: length,
      });
    },
    /** Its player breaks down, forgetting where it was. */
    breakDown() {
      clearTimeout(next);
      become("unstarted");
      head = 0;
      said = 0;
      events?.broke();
    },
    /** Someone clicks elsewhere on the page. */
    clickPage() {
      clicked = true;
    },
    /** Someone clicks the video itself, which plays or pauses it. */
    clickVideo() {
      clicked = true;
      if (state === "playing") {
        pause();
      } else {
        play();
      }
    },
    get state() {
      return state;
    },
    get videoId() {
      return videoId;
    },
    /** Where the video really is. */
    get at() {
      return state === "playing" ? now() : head;
    },
    get captions() {
      return captions;
    },
    get speed() {
      return speed;
    },
    get plays() {
      return plays;
    },
  };
}
