import { TICK_MS, randomDelay } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import type { Stroke } from "../headless.ts";

/** Where sims start their strokes, in page units: about a laptop's screen, around where people start. */
export const AREA = { width: 1200, height: 800 };

/** The shortest and longest a sim rests between strokes. */
export const REST_MS = { min: 800, max: 4000 };

/** The fewest and most ticks a stroke takes. */
const STROKE_TICKS = { min: 5, max: 20 };
const POINTS_PER_TICK = 4;
const STEP = 8;

const COLORS = ["black", "blue", "green", "orange", "red", "violet"] as const;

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
      x: (random() - 0.5) * AREA.width,
      y: (random() - 0.5) * AREA.height,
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
      points.push({ x: x + Math.cos(heading) * STEP, y: y + Math.sin(heading) * STEP });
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
