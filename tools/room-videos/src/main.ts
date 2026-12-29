import { FRONT_HEIGHT, FRONT_WIDTH, drawFront } from "./front.ts";
import { createRoom } from "./room.ts";
import { PARTS, SECONDS, storyAt } from "./story.ts";

const FPS = 30;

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

async function post(path: string, body?: Blob) {
  const response = await fetch(path, { method: "POST", body });
  if (!response.ok) {
    throw new Error(`${path}: ${response.status} ${await response.text()}`);
  }
}

/** Sends every frame to the dev server, which then makes the videos. Slow frames can't make it stutter. */
async function render() {
  const frames = Math.round(SECONDS * FPS);
  for (let frame = 0; frame < frames; frame++) {
    draw(frame / FPS);
    // One at a time, as each is read off the one canvas.
    const png = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve);
    });
    await post(`/render/frame/${frame}`, png!);
    status.value = `Rendering ${frame + 1} of ${frames}`;
  }
  for (const { name, from, to } of [{ name: "seat-mapping", from: 0, to: SECONDS }, ...PARTS]) {
    status.value = `Making ${name}`;
    const first = Math.round(from * FPS);
    const query = `fps=${FPS}&first=${first}&count=${Math.round(to * FPS) - first}`;
    await post(`/render/video/${name}?${query}`);
  }
  status.value = "Render finished";
}

function play(now: number) {
  draw((now / 1000) % SECONDS);
  requestAnimationFrame(play);
}

const query = new URLSearchParams(location.search);
const at = query.get("at");
if (query.has("render")) {
  try {
    await render();
  } catch (error) {
    status.value = `Render failed: ${String(error)}`;
  }
} else if (at === null) {
  requestAnimationFrame(play);
} else {
  draw(Number(at));
}
