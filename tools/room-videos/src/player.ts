import type { Film } from "./film.ts";
import { renderFrames } from "./render.ts";
import { createRoom } from "./room.ts";
import { channelsOf, headroom } from "./sound.ts";
import { FRONT_HEIGHT, FRONT_WIDTH } from "./stage.ts";
import { FINISHED, STATUS_PATH, failedStatus } from "./status.ts";

const pageClock = () => performance.now() / 1000;

/** Opens `film` as the page's address asks: to play, stopped at one moment, or to make its videos. */
export async function openFilm(film: Film, query: URLSearchParams) {
  const canvas = document.querySelector<HTMLCanvasElement>("#video")!;
  const status = document.querySelector<HTMLOutputElement>("#status")!;
  const front = document.createElement("canvas");
  front.width = FRONT_WIDTH;
  front.height = FRONT_HEIGHT;
  const ctx = front.getContext("2d")!;
  const room = createRoom(canvas, front);

  function draw(seconds: number) {
    const shot = film.shotAt(seconds);
    shot.drawFront(ctx);
    room.draw(shot);
  }

  const say = (words: string) => {
    status.value = words;
  };

  /** How far into the film it is, in seconds: by the page's clock, until there's sound to follow. */
  let clock = pageClock;

  function play() {
    const now = clock() % film.seconds;
    // What isn't here in time is left out, so the picture keeps to its sound.
    film.ready?.(now).catch((error: unknown) => say(String(error)));
    draw(now);
    requestAnimationFrame(play);
  }

  /** Starts the film again with its sound, over and over, with the picture following what's heard. */
  async function playWithSound() {
    const context = new AudioContext();
    say("Working out the sound…");
    const sound = await film.hear((part) => {
      say(`Working out the sound… ${Math.floor(part * 100)}%`);
    });
    const loudness = new GainNode(context, { gain: headroom(channelsOf(sound)) });
    const source = new AudioBufferSourceNode(context, { buffer: sound, loop: true });
    source.connect(loudness).connect(context.destination);
    const start = context.currentTime + 0.1;
    source.start(start);
    clock = () => Math.max(0, context.currentTime - context.outputLatency - start);
    say("Playing with sound");
  }

  const at = query.get("at");
  const wanted = query.get("render");
  if (wanted !== null) {
    const tell = (words: string) => {
      say(words);
      void fetch(`${STATUS_PATH}?${encodeURIComponent(words)}`, { method: "POST" });
    };
    try {
      if (wanted !== "sound") {
        await renderFrames(canvas, film, draw, tell);
      }
      await film.makeVideos(tell);
      tell(FINISHED);
    } catch (error) {
      tell(failedStatus(error));
    }
  } else if (at === null) {
    const button = document.querySelector<HTMLButtonElement>("#sound")!;
    button.hidden = false;
    button.addEventListener("click", () => {
      button.hidden = true;
      playWithSound().catch((error: unknown) => {
        button.hidden = false;
        say(`Couldn't play the sound: ${String(error)}`);
      });
    });
    requestAnimationFrame(play);
  } else {
    await film.ready?.(Number(at));
    draw(Number(at));
  }
}
