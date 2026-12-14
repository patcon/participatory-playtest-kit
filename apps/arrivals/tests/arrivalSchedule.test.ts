import { seededRandom } from "simulator";
import { describe, expect, it } from "vite-plus/test";
import { ARRIVAL_SHAPES, arrivalFraction } from "../src/simulation/arrivalSchedule.ts";
import type { ArrivalShape } from "../src/simulation/arrivalSchedule.ts";

/** Where `count` sims arrive, each drawing in turn from one seeded `random`. */
function arrivals(shape: ArrivalShape, count: number, seed: number): Array<number> {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => arrivalFraction[shape](random));
}

describe("arrivalFraction", () => {
  it.each(ARRIVAL_SHAPES)("puts every %s arrival within the window", (shape) => {
    expect(arrivals(shape, 200, 1).every((at) => at >= 0 && at < 1)).toBe(true);
  });

  it("is repeatable from a seed", () => {
    expect(arrivals("bell", 20, 7)).toEqual(arrivals("bell", 20, 7));
  });

  it.each([
    ["bell", 0.4, 0.6],
    ["rush", 0, 0.25],
    ["spread", 0.45, 0.55],
  ] as const)("puts the median %s arrival between %d and %d of the window", (shape, low, high) => {
    const median = arrivals(shape, 1001, 3).toSorted((a, b) => a - b)[500] ?? 0;
    expect(median).toBeGreaterThan(low);
    expect(median).toBeLessThan(high);
  });
});
