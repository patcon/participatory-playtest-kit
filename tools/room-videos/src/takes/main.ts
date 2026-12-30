import { AXIS_LABEL_PRESETS } from "../../../../packages/features/valence/src/remote/lib/axisLabels.ts";
import { PHONE_HEIGHT, PHONE_WIDTH, STAGE } from "../stage.ts";
import type { Point } from "../thumb-arc.ts";
import { CLIP } from "../watch-party/footage.ts";
import { ASKS } from "./asks.ts";
import type { Ask } from "./asks.ts";
import { crowdIn, placeIn } from "./take.ts";
import type { Sample, Take } from "./take.ts";

const WORDS = AXIS_LABEL_PRESETS["attracted-repelled"];
const DOT = 9;
/** How much of its way a replay leaves behind it, in seconds. */
const TRAIL_S = 1.2;

const find = <E extends Element>(selector: string) => document.querySelector<E>(selector)!;
const asks = find<HTMLElement>("#asks");
const heading = find<HTMLElement>("#ask");
const clip = find<HTMLVideoElement>("#clip");
const pad = find<HTMLCanvasElement>("#pad");
const says = find<HTMLElement>("#says");
const after = find<HTMLElement>("#after");
const ctx = pad.getContext("2d")!;

/** What's going on: waiting for a click, taking one down, or showing one back. `since` is by the page's clock, in ms. */
type Doing =
  | { is: "waiting" }
  | { is: "recording"; since: number; samples: Array<Sample> }
  | { is: "replaying"; since: number; take: Take }
  | { is: "done"; take: Take };

let ask: Ask = ASKS[0];
let doing: Doing = { is: "waiting" };
/** Where the pointer is on the pad, or null while it's off it, or a finger's up. */
let pointer: Point | null = null;

const now = () => performance.now();
const say = (words: string) => {
  // Said again, a status is read out again.
  if (says.textContent !== words) {
    says.textContent = words;
  }
};

/** Has the video where the ask starts. */
function rewind() {
  if (ask.from !== undefined) {
    clip.currentTime = ask.from - CLIP.from;
  }
}

/** Starts the video, if the ask has one, and gives the time by the page's clock. */
async function begin(): Promise<number> {
  if (ask.from !== undefined) {
    await clip.play();
  }
  return now();
}

/** How far into the ask it was at `when` by the page's clock, in seconds: by the video, if it has one, as that can stall. */
const reached = (since: number, when: number) =>
  Math.max(
    0,
    ask.from === undefined
      ? (when - since) / 1000
      : clip.currentTime + CLIP.from - ask.from - (now() - when) / 1000,
  );

function wait() {
  doing = { is: "waiting" };
  clip.pause();
  clip.hidden = ask.from === undefined;
  rewind();
  after.classList.remove("ready");
  say("Click the pad to start. Your pointer is the thumb, and leaving the pad lifts it.");
}

function choose(chosen: Ask) {
  ask = chosen;
  heading.textContent = ask.ask;
  // A crowd is seen on the front, and one person on their phone.
  [pad.width, pad.height] =
    ask.who === "everyone" ? [STAGE.width / 3, STAGE.height - 48] : [PHONE_WIDTH, PHONE_HEIGHT];
  for (const button of asks.querySelectorAll("button")) {
    button.ariaCurrent = String(button.dataset.id === ask.id);
  }
  wait();
}

async function record() {
  const since = await begin();
  const samples: Array<Sample> = [{ at: 0, ...(pointer ?? { up: true as const }) }];
  doing = { is: "recording", since, samples };
}

async function replay(take: Take) {
  after.classList.add("ready");
  rewind();
  doing = { is: "replaying", since: await begin(), take };
}

const failed = (error: unknown) => {
  // Going on to something else while the video's starting isn't a failure.
  if (!(error instanceof DOMException && error.name === "AbortError")) {
    say(`That didn’t work: ${String(error)}`);
  }
};

/** Notes where the thumb is now, if it's being recorded. */
function note(at: number) {
  if (doing.is === "recording") {
    doing.samples.push({ at: reached(doing.since, at), ...(pointer ?? { up: true as const }) });
  }
}

function moved(event: PointerEvent) {
  const box = pad.getBoundingClientRect();
  // All the browser had since the last frame, so a flick keeps its shape.
  const all = event.getCoalescedEvents();
  for (const { clientX, clientY, timeStamp } of all.length > 0 ? all : [event]) {
    const at = { x: (clientX - box.left) / box.width, y: (clientY - box.top) / box.height };
    pointer = Math.min(at.x, at.y) >= 0 && Math.max(at.x, at.y) <= 1 ? at : null;
    note(timeStamp);
  }
}

function lifted({ timeStamp }: PointerEvent) {
  pointer = null;
  note(timeStamp);
}

pad.addEventListener("pointerdown", moved);
pad.addEventListener("pointermove", moved);
pad.addEventListener("pointerleave", lifted);
pad.addEventListener("pointercancel", lifted);
pad.addEventListener("click", () => {
  if (doing.is === "waiting") {
    record().catch(failed);
  }
});

function dot({ x, y }: Point, colour: string, size = DOT) {
  ctx.beginPath();
  ctx.arc(x * pad.width, y * pad.height, size, 0, 2 * Math.PI);
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawPad() {
  ctx.fillStyle = "#1c1d22";
  ctx.fillRect(0, 0, pad.width, pad.height);
  ctx.fillStyle = "#aaa";
  ctx.font = "600 15px system-ui";
  ctx.textBaseline = "middle";
  const word = (text: string, align: CanvasTextAlign, x: number, y: number) => {
    ctx.textAlign = align;
    ctx.fillText(text.toUpperCase(), x * pad.width, y * pad.height);
  };
  word(WORDS.positive, "right", 0.95, 0.06);
  word(WORDS.negative, "left", 0.05, 0.94);
  word(WORDS.neutral, "right", 0.95, 0.94);
}

function drawTake(take: Take, at: number) {
  if (ask.who === "everyone") {
    for (const place of crowdIn(take, at)) {
      dot(place, "rgb(255 255 255 / 0.55)");
    }
  }
  for (let ago = TRAIL_S; ago > 0; ago -= 1 / 60) {
    const place = placeIn(take, at - ago);
    if (place) {
      dot(place, `rgb(250 204 21 / ${0.3 * (1 - ago / TRAIL_S)})`, 4);
    }
  }
  const place = placeIn(take, at);
  if (place) {
    dot(place, "#facc15");
  }
}

function frame() {
  drawPad();
  if (doing.is === "waiting") {
    if (ask.starts) {
      ctx.beginPath();
      ctx.arc(ask.starts.x * pad.width, ask.starts.y * pad.height, 16, 0, 2 * Math.PI);
      ctx.strokeStyle = "#facc15";
      ctx.stroke();
    }
  } else {
    const at = doing.is === "done" ? doing.take.seconds : reached(doing.since, now());
    if (doing.is === "recording") {
      const mark = ask.marks?.findLast((one) => one.at <= at);
      say(`Recording, ${Math.ceil(Math.max(0, ask.seconds - at))} s left. ${mark?.says ?? ""}`);
      // Held still, there's nothing from the pointer, which would play back as a drift.
      note(now());
      if (pointer) {
        dot(pointer, "#facc15");
      }
    } else {
      drawTake(doing.take, at);
    }
    if (doing.is === "recording" && at >= ask.seconds) {
      // The pointer's own times can be a little before the frame's.
      const samples = doing.samples.toSorted((a, b) => a.at - b.at);
      const take = { ask: ask.id, from: ask.from, seconds: ask.seconds, samples };
      doing = { is: "done", take };
      say(ask.who === "everyone" ? "You’re yellow, with a crowd around you." : "That’s your take.");
      replay(take).catch(failed);
    } else if (doing.is === "replaying" && at >= ask.seconds) {
      clip.pause();
      doing = { is: "done", take: doing.take };
    }
  }
  requestAnimationFrame(frame);
}

async function keep(take: Take) {
  const response = await fetch(`/takes/${take.ask}/${Date.now()}`, {
    method: "POST",
    // To a tenth of a millisecond, and finer than a pixel.
    body: JSON.stringify(take, (_, value: unknown) =>
      typeof value === "number" ? Number(value.toFixed(4)) : value,
    ),
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  const next = ASKS[(ASKS.indexOf(ask) + 1) % ASKS.length];
  asks.querySelector(`[data-id="${take.ask}"]`)!.textContent = `✓ ${ask.name}`;
  choose(next);
  say(`Kept. Next: ${next.name}. Click the pad to start.`);
}

/** The take that's been made, while there is one. */
const made = () => (doing.is === "replaying" || doing.is === "done" ? doing.take : undefined);

find("#again").addEventListener("click", wait);
find("#keep").addEventListener("click", () => {
  const take = made();
  if (take) {
    keep(take).catch(failed);
  }
});
find("#replay").addEventListener("click", () => {
  const take = made();
  if (take) {
    replay(take).catch(failed);
  }
});

for (const one of ASKS) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.id = one.id;
  button.textContent = one.name;
  button.addEventListener("click", () => choose(one));
  asks.append(button);
}
choose(ask);
requestAnimationFrame(frame);
