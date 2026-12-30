// Only types: `server/phoneLink.ts` serves this file on its own, so it can import nothing else.
import type { FromPhone, Point } from "./take.ts";

type Sent = Extract<FromPhone, { touches: unknown }>["touches"][number];

const SYNCS = 12;
/** Once it's been still for this long, a finger is said to be, so that it's not taken for a slow move. */
const STILL_MS = 50;

const dots = document.querySelector("#dots")!;
const record = document.querySelector<HTMLButtonElement>("#record")!;

/** From this page's clock to the computer's: by the quickest of a few answers, as it's the least out. */
async function syncClock(): Promise<number> {
  let best = { took: Infinity, ahead: 0 };
  for (let i = 0; i < SYNCS; i++) {
    const asked = performance.now();
    const response = await fetch("clock", { cache: "no-store" });
    const clock = Number(await response.text());
    const took = performance.now() - asked;
    if (took < best.took) {
      best = { took, ahead: clock - (asked + took / 2) };
    }
  }
  return best.ahead;
}

const ahead = await syncClock();
/** The fingers that are down, by the browser's id, with a small one of ours. */
const fingers = new Map<number, { id: number; at: Point; moved: number }>();
let unsent: Array<Sent> = [];
let sending = false;

const post = (what: FromPhone) => fetch("send", { method: "POST", body: JSON.stringify(what) });

/** Sends all there is, one lot at a time, so they get there in order. */
async function send() {
  sending = true;
  const touches = unsent;
  unsent = [];
  try {
    await post({ pad: { width: innerWidth, height: innerHeight }, touches });
  } catch {
    record.textContent = "Lost it";
  }
  sending = false;
}

const freeId = () => {
  const taken = new Set([...fingers.values()].map(({ id }) => id));
  let id = 0;
  while (taken.has(id)) {
    id++;
  }
  return id;
};

function onMove(event: PointerEvent) {
  const finger = fingers.get(event.pointerId);
  if (!finger) {
    return;
  }
  // All the browser had since the last frame, so a flick keeps its shape.
  const all = event.getCoalescedEvents?.() ?? [];
  for (const { clientX, clientY, timeStamp } of all.length > 0 ? all : [event]) {
    finger.at = { x: clientX / innerWidth, y: clientY / innerHeight };
    finger.moved = timeStamp;
    unsent.push({ when: timeStamp + ahead, id: finger.id, at: finger.at });
  }
}

function onUp({ pointerId, timeStamp }: PointerEvent) {
  const finger = fingers.get(pointerId);
  if (finger) {
    fingers.delete(pointerId);
    unsent.push({ when: timeStamp + ahead, id: finger.id, at: null });
  }
}

addEventListener("pointerdown", (event) => {
  fingers.set(event.pointerId, { id: freeId(), at: { x: 0, y: 0 }, moved: 0 });
  onMove(event);
});
addEventListener("pointermove", onMove);
addEventListener("pointerup", onUp);
addEventListener("pointercancel", onUp);
addEventListener("contextmenu", (event) => event.preventDefault());

// A press on it isn't a touch on the pad.
record.addEventListener("pointerdown", (event) => event.stopPropagation());
record.addEventListener("click", () => void post({ press: "record" }));

const news = new EventSource("news");
news.addEventListener("message", ({ data }: MessageEvent<string>) => {
  const recording = data === "true";
  record.textContent = recording ? "Stop" : "Record";
  record.ariaPressed = String(recording);
  // Said here too, so that a computer whose page was opened again knows there's a phone.
  void send();
});

function frame() {
  const now = performance.now();
  for (const finger of fingers.values()) {
    if (now - finger.moved > STILL_MS) {
      finger.moved = now;
      unsent.push({ when: now + ahead, id: finger.id, at: finger.at });
    }
  }
  dots.setAttribute(
    "d",
    [...fingers.values()].map(({ at }) => `M${at.x * innerWidth} ${at.y * innerHeight}h0`).join(""),
  );
  if (!sending && unsent.length > 0) {
    void send();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
