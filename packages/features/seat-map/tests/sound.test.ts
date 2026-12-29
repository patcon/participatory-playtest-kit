import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { gapS } from "../src/sound/score.ts";
import { struck } from "../src/sound/struck.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const pace = { edge: 1, centre: 0.2 };

/** A struck voice, and the level of each strike so far. */
function striking(busyS = 0) {
  const strikes: Array<number> = [];
  const voice = struck(pace, (level) => {
    strikes.push(level);
    return busyS;
  });
  return { voice, strikes };
}

describe("a struck voice", () => {
  it("strikes soon after the circle arrives, and not at all before", () => {
    const { voice, strikes } = striking();
    voice.follow(0, 0);
    vi.advanceTimersByTime(5000);
    expect(strikes).toEqual([]);
    voice.follow(0.5, 0);
    vi.advanceTimersByTime(150);
    expect(strikes).toEqual([0.5]);
  });

  it("strikes more often nearer the middle, and stops once the circle has gone", () => {
    const counts = [1, 0.1].map((level) => {
      const { voice, strikes } = striking();
      voice.follow(level, 0);
      vi.advanceTimersByTime(20_000);
      const count = strikes.length;
      voice.follow(0, 0);
      vi.advanceTimersByTime(20_000);
      expect(strikes).toHaveLength(count);
      return count;
    });
    expect(counts[0]).toBeGreaterThan(2 * counts[1]);
  });

  it("isn't struck over and over by a rim that wavers over it", () => {
    const { voice, strikes } = striking();
    for (let i = 0; i < 50; i++) {
      voice.follow(0.1, 0);
      vi.advanceTimersByTime(10);
      voice.follow(0, 0);
      vi.advanceTimersByTime(10);
    }
    expect(strikes.length).toBeLessThanOrEqual(10);
  });

  it("lets a call finish before the next, even if the circle leaves and returns", () => {
    const { voice, strikes } = striking(2);
    voice.follow(1, 0);
    vi.advanceTimersByTime(150);
    voice.follow(0, 0);
    voice.follow(1, 0);
    vi.advanceTimersByTime(1700);
    expect(strikes).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(strikes).toHaveLength(2);
  });
});

describe("gapS", () => {
  it("spreads from half to one and a half times the pace", () => {
    expect(gapS(pace, 0, () => 0)).toBeCloseTo(0.5);
    expect(gapS(pace, 1, () => 1)).toBeCloseTo(0.3);
  });
});
