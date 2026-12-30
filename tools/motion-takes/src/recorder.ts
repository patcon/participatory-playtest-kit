import type { Point, Touch } from "./take.ts";
import { video } from "./video.ts";

/** A finger held still for this long says so, or it'd look like a slow move to its next place. */
const STILL_MS = 50;
/** How much of what's just been is kept to be drawn, while nothing's recorded. */
const KEPT_S = 3;

const seconds = (ms: number) => ms / 1000;
/** Finer than a pixel, and than a frame. */
const short = (value: number) => Number(value.toFixed(4));

/** Every finger on the pad, by the page's clock in ms, and all they do while it's recording. */
function createRecorder() {
  const down = new Map<number, { at: Point; moved: number }>();
  let recent: Array<Touch> = [];
  let recording: { since: number; touches: Array<Touch> } | undefined;

  function note(id: number, at: Point | null, when: number) {
    const what = at ? { x: short(at.x), y: short(at.y) } : { up: true as const };
    recent.push({ at: seconds(when), id, ...what });
    if (recording) {
      const time = video.timeAt(when);
      recording.touches.push({
        at: short(Math.max(0, seconds(when - recording.since))),
        id,
        ...what,
        ...(time !== undefined && { video: short(time) }),
      });
    }
  }

  return {
    touch: (id: number, at: Point | null, when: number) => {
      if (at) {
        down.set(id, { at, moved: when });
      } else if (!down.delete(id)) {
        return;
      }
      note(id, at, when);
    },
    isDown: (id: number) => down.has(id),
    isRecording: () => recording !== undefined,
    /** Lifts every finger, as when whatever they were on is gone. */
    clear: () => {
      for (const id of down.keys()) {
        down.delete(id);
        note(id, null, performance.now());
      }
    },
    /** Says so for each finger that's still. For a pointer here, each frame: a phone says it itself. */
    still: (now: number) => {
      for (const [id, finger] of down) {
        if (now - finger.moved > STILL_MS) {
          finger.moved = now;
          note(id, finger.at, now);
        }
      }
    },
    /** What's just been, in seconds by the page's clock. */
    recent: (now: number) => {
      recent = recent.filter(({ at }) => at > seconds(now) - KEPT_S);
      return recent;
    },
    start: (since: number) => {
      recording = { since, touches: [] };
      for (const [id, { at }] of down) {
        note(id, at, since);
      }
    },
    /** Ends it, and gives what was done and for how long. */
    stop: () => {
      const { since, touches } = recording ?? { since: performance.now(), touches: [] };
      recording = undefined;
      return {
        seconds: short(seconds(performance.now() - since)),
        // A phone's come a little late, so they can be out of order.
        touches: touches.toSorted((a, b) => a.at - b.at),
      };
    },
  };
}

export const recorder = createRecorder();
