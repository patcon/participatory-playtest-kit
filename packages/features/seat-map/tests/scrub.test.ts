import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { spaced } from "../src/front/spaced.ts";
import { brightened, levelAt, pointerAt } from "../src/scrub.ts";

const at = (x: number, y = 0.5) => ({ x, y });
/** Out from the centre of a circle to just past its rim. */
const levelsAcross = (fade: number) =>
  [0.5, 0.58, 0.65, 0.69, 0.71].map((x) =>
    Number(levelAt(at(x), [at(0.5)], { radius: 0.2, fade }).toFixed(6)),
  );

describe("how lit a place is", () => {
  it("is 1 at the centre and falls evenly to 0 at the rim and past it", () => {
    const levels = [0.5, 0.55, 0.6, 0.7, 0.9].map((x) =>
      levelAt(at(x), [at(0.5)], { radius: 0.2, fade: 1 }),
    );
    expect(levels.map((level) => Number(level.toFixed(6)))).toEqual([1, 0.75, 0.5, 0, 0]);
  });

  it("falls only over the outer share of the radius that fades, down to a hard edge", () => {
    expect(levelsAcross(0.5)).toEqual([1, 1, 0.5, 0.1, 0]);
    expect(levelsAcross(0)).toEqual([1, 1, 1, 1, 0]);
  });

  it("is by the nearest of several circles, and 0 with none", () => {
    expect(levelAt(at(0.5), [at(0.1), at(0.6), null], { radius: 0.2, fade: 1 })).toBeCloseTo(0.5);
    expect(levelAt(at(0.5), [null], { radius: 0.2, fade: 1 })).toBe(0);
    expect(levelAt(at(0.5), [], { radius: 0.2, fade: 1 })).toBe(0);
  });

  it("can have its circle's centre a little off the map, but not far", () => {
    expect(pointerAt(at(-0.1))).toEqual(at(-0.1));
    expect(pointerAt(at(3))).toBeNull();
  });
});

describe("brightening a colour", () => {
  it("takes a dark one up to full brightness, keeping its hue", () => {
    expect(brightened("#404000")).toBe("#ffff00");
    expect(brightened("#004000")).toBe("#00ff00");
  });

  it("lifts pure blue and red, which give little light even at full", () => {
    expect(brightened("#000080")).toBe(brightened("#0000ff"));
    expect(brightened("#0000ff")).toMatch(/^#([\da-f]{2})\1ff$/);
    expect(brightened("#0000ff")).not.toBe("#0000ff");
    expect(brightened("#ff0000")).toMatch(/^#ff(?!00)([\da-f]{2})\1$/);
  });

  it("leaves a bright one alone, and turns black and grey white", () => {
    expect(brightened("#ffee00")).toBe("#ffee00");
    expect(brightened("#ffffff")).toBe("#ffffff");
    expect(brightened("#000000")).toBe("#ffffff");
    expect(brightened("#555555")).toBe("#ffffff");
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
