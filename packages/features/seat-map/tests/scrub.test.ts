import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { spaced } from "../src/front/spaced.ts";
import { levelAt, pointerAt } from "../src/scrub.ts";

const at = (x: number, y = 0.5) => ({ x, y });

describe("how lit a place is", () => {
  it("is 1 at the centre and falls evenly to 0 at the rim and past it", () => {
    const levels = [0.5, 0.55, 0.6, 0.7, 0.9].map((x) => levelAt(at(x), [at(0.5)], 0.2));
    expect(levels.map((level) => Number(level.toFixed(6)))).toEqual([1, 0.75, 0.5, 0, 0]);
  });

  it("is by the nearest of several circles, and 0 with none", () => {
    expect(levelAt(at(0.5), [at(0.1), at(0.6), null], 0.2)).toBeCloseTo(0.5);
    expect(levelAt(at(0.5), [null], 0.2)).toBe(0);
    expect(levelAt(at(0.5), [], 0.2)).toBe(0);
  });

  it("can have its circle's centre a little off the map, but not far", () => {
    expect(pointerAt(at(-0.1))).toEqual(at(-0.1));
    expect(pointerAt(at(3))).toBeNull();
  });
});

describe("sending at most so often", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends the first at once, then the latest each time, and always the last", () => {
    const sent: Array<number> = [];
    const send = spaced<number>(30, (value) => sent.push(value));
    for (let i = 0; i <= 10; i++) {
      send(i);
      vi.advanceTimersByTime(10);
    }
    expect(sent).toEqual([0, 2, 5, 8]);
    vi.advanceTimersByTime(30);
    expect(sent).toEqual([0, 2, 5, 8, 10]);
    vi.advanceTimersByTime(100);
    send(11);
    expect(sent.at(-1)).toBe(11);
  });
});
