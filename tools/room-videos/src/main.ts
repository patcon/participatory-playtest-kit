import { FRONT_HEIGHT, FRONT_WIDTH, drawFront } from "./front.ts";
import { renderFrames, renderVideos } from "./render.ts";
import { createRoom } from "./room.ts";
import { SECONDS, storyAt } from "./story.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#video")!;
const status = document.querySelector<HTMLOutputElement>("#status")!;
const front = document.createElement("canvas");
front.width = FRONT_WIDTH;
front.height = FRONT_HEIGHT;
const ctx = front.getContext("2d")!;
const room = createRoom(canvas, front);

function draw(seconds: number) {
  const moment = storyAt(seconds);
  drawFront(ctx, moment);
  room.draw(moment);
}

const say = (words: string) => {
  status.value = words;
};

function play(now: number) {
  draw((now / 1000) % SECONDS);
  requestAnimationFrame(play);
}

const query = new URLSearchParams(location.search);
const at = query.get("at");
const wanted = query.get("render");
if (wanted !== null) {
  try {
    if (wanted !== "sound") {
      await renderFrames(canvas, draw, say);
    }
    await renderVideos(say);
    say("Render finished");
  } catch (error) {
    say(`Render failed: ${String(error)}`);
  }
} else if (at === null) {
  requestAnimationFrame(play);
} else {
  draw(Number(at));
}
