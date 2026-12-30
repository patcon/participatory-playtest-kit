// Only types: `scripts/phoneLink.ts` serves this file on its own, so it can import nothing else.
import type { Point } from "../thumb-arc.ts";
import type { Does, FromPhone, Thumb, ToPhone } from "./link.ts";

const SYNCS = 12;
/** Once it's been still for this long, a thumb is said to be, so that it's not taken for a slow move. */
const STILL_MS = 50;

const find = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!;
const [dot, starts, after, says] = [find("dot"), find("starts"), find("after"), find("says")];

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

function put(mark: HTMLElement, at: Point | null | undefined) {
  mark.hidden = !at;
  if (at) {
    mark.style.left = `${at.x * 100}%`;
    mark.style.top = `${at.y * 100}%`;
  }
}

const ahead = await syncClock();
let unsent: Array<Thumb> = [];
let sending = false;
let finger: number | null = null;
let place: Point | null = null;
let moved = 0;

const post = (what: FromPhone) => fetch("send", { method: "POST", body: JSON.stringify(what) });

/** Sends all there is, one lot at a time, so they get there in order. */
async function send() {
  if (sending || unsent.length === 0) {
    return;
  }
  sending = true;
  const thumbs = unsent;
  unsent = [];
  try {
    await post({ thumbs });
  } catch {
    says.textContent = "Lost the computer. Scan the code again.";
  }
  sending = false;
}

function note(at: Point | null, when: number) {
  place = at;
  moved = when;
  unsent.push({ when: when + ahead, at });
  put(dot, at);
}

function onMove(event: PointerEvent) {
  if (event.pointerId !== finger) {
    return;
  }
  const all = event.getCoalescedEvents?.() ?? [];
  for (const { clientX, clientY, timeStamp } of all.length > 0 ? all : [event]) {
    note({ x: clientX / innerWidth, y: clientY / innerHeight }, timeStamp);
  }
}

function onUp({ pointerId, timeStamp }: PointerEvent) {
  if (pointerId === finger) {
    finger = null;
    note(null, timeStamp);
  }
}

addEventListener("pointerdown", (event) => {
  if (finger === null) {
    finger = event.pointerId;
    onMove(event);
  }
});
addEventListener("pointermove", onMove);
addEventListener("pointerup", onUp);
addEventListener("pointercancel", onUp);
addEventListener("contextmenu", (event) => event.preventDefault());

// A button's press isn't a thumb's.
after.addEventListener("pointerdown", (event) => event.stopPropagation());
const BUTTONS: ReadonlyArray<Does> = ["keep", "again", "replay"];
for (const does of BUTTONS) {
  find(does).addEventListener("click", () => void post({ does }));
}

const news = new EventSource("news");
news.addEventListener("message", ({ data }: MessageEvent<string>) => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- only our own server's, and a schema can't be imported here
  const shown: ToPhone = JSON.parse(data);
  find("ask").textContent = shown.ask;
  says.textContent = shown.says;
  find("positive").textContent = shown.words.positive;
  find("negative").textContent = shown.words.negative;
  find("neutral").textContent = shown.words.neutral ?? "";
  after.hidden = !shown.ready;
  put(starts, shown.starts);
});

function frame() {
  const now = performance.now();
  if (place && now - moved > STILL_MS) {
    note(place, now);
  }
  void send();
  requestAnimationFrame(frame);
}
// Says that it's here.
await post({ thumbs: [] });
requestAnimationFrame(frame);
