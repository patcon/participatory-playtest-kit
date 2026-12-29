import type { Point, Touch } from "../point.ts";

/** The spring each cursor follows its finger on, a step at a time: the reaction canvas's own tuning. */
const STIFFNESS = 0.12;
const DAMPING = 0.5;
/** One step, in seconds: fixed, so a cursor moves the same on a 120 Hz screen as on a 60 Hz one. */
const STEP_S = 1 / 60;
/** How early a step can be taken, or a frame a hair short of one would stand still, and the next leap two. */
const EARLY_S = STEP_S / 4;
/** Nearer than this to its finger, and slower a step, a cursor is there: under a tenth of a pixel on a 4K screen. */
const SETTLED = 0.00002;

export interface Cursor extends Point {
  /** Where its finger is. */
  to: Point;
  vx: number;
  vy: number;
}

export interface Springs {
  /** Everyone's cursor, by pid. */
  cursors: ReadonlyMap<string, Cursor>;
  /** Heads each cursor for its finger: a new one starts there, and a lifted one's goes. True if any changed. */
  aim: (touches: ReadonlyMap<string, Touch>) => boolean;
  /** Moves the cursors on by `dt` seconds. True if any moved. */
  step: (dt: number) => boolean;
}

function settle(cursor: Cursor): boolean {
  const { to, x, y, vx, vy } = cursor;
  const far = Math.max(Math.abs(to.x - x), Math.abs(to.y - y), Math.abs(vx), Math.abs(vy));
  if (far > SETTLED) {
    return false;
  }
  Object.assign(cursor, { ...to, vx: 0, vy: 0 });
  return true;
}

/** Everyone's cursors, gliding between the places the room sends about 20 times a second. */
export function createSprings(): Springs {
  const cursors = new Map<string, Cursor>();
  let seen: ReadonlyMap<string, Touch> | undefined;
  let unspent = 0;
  return {
    cursors,
    aim(touches) {
      // The room's map is a new one whenever it changes.
      if (touches === seen) {
        return false;
      }
      seen = touches;
      for (const pid of cursors.keys()) {
        if (!touches.get(pid)) {
          cursors.delete(pid);
        }
      }
      for (const [pid, to] of touches) {
        const cursor = cursors.get(pid);
        if (cursor && to) {
          cursor.to = to;
        } else if (to) {
          cursors.set(pid, { ...to, to, vx: 0, vy: 0 });
        }
      }
      return true;
    },
    step(dt) {
      const moving = [...cursors.values()].filter((cursor) => !settle(cursor));
      if (moving.length === 0) {
        unspent = 0;
        return false;
      }
      unspent += dt;
      for (; unspent >= STEP_S - EARLY_S; unspent -= STEP_S) {
        for (const cursor of moving) {
          cursor.vx = cursor.vx * DAMPING + (cursor.to.x - cursor.x) * STIFFNESS;
          cursor.vy = cursor.vy * DAMPING + (cursor.to.y - cursor.y) * STIFFNESS;
          cursor.x += cursor.vx;
          cursor.y += cursor.vy;
        }
      }
      return true;
    },
  };
}
