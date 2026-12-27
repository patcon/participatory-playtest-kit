import { TICK_MS, randomDelay } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { BOARD } from "../feature.ts";
import type { Stroke } from "../headless.ts";

/** The shortest and longest a sim rests between strokes. */
export const REST_MS = { min: 800, max: 4000 };

/** The fewest and most ticks a stroke takes. */
const STROKE_TICKS = { min: 5, max: 20 };
const POINTS_PER_TICK = 4;
const STEP = 8;

const COLORS = ["black", "blue", "green", "orange", "red", "violet"] as const;

/** `offset` from `start`, stopped at 0 or `size`. */
function within(offset: number, start: number, size: number): number {
  return Math.min(Math.max(start + offset, 0), size) - start;
}

/** A sim rests a while, then draws a wandering line a little each tick, always in its own colour. */
export const scribbler: SimPolicy<Stroke> = (random, id) => {
  const color = COLORS[Math.floor(random() * COLORS.length)];
  const rest = () => randomDelay(REST_MS.min, REST_MS.max, random);
  let strokes = 0;
  let next = rest();
  let stroke: Stroke | undefined;
  let heading = 0;
  let ticksLeft = 0;

  const begin = (): Stroke => {
    strokes += 1;
    heading = random() * 2 * Math.PI;
    ticksLeft = randomDelay(STROKE_TICKS.min, STROKE_TICKS.max, random);
    return {
      id: `${id}-${strokes}`,
      x: random() * BOARD.width,
      y: random() * BOARD.height,
      points: [{ x: 0, y: 0 }],
      color,
      done: false,
    };
  };

  const extend = (from: Stroke): Stroke => {
    const points = [...from.points];
    for (let i = 0; i < POINTS_PER_TICK; i += 1) {
      const { x, y } = points.at(-1)!;
      heading += (random() - 0.5) * 0.9;
      points.push({
        x: within(x + Math.cos(heading) * STEP, from.x, BOARD.width),
        y: within(y + Math.sin(heading) * STEP, from.y, BOARD.height),
      });
    }
    ticksLeft -= 1;
    return { ...from, points, done: ticksLeft <= 0 };
  };

  return {
    act: (tMs) => {
      if (tMs < next) {
        return [];
      }
      const drawn = extend(stroke ?? begin());
      stroke = drawn.done ? undefined : drawn;
      next = tMs + (drawn.done ? rest() : TICK_MS);
      return [drawn];
    },
  };
};
