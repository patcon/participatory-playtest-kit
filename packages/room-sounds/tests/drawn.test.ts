import { describe, expect, it } from "vite-plus/test";
import { untilDrawn } from "../src/drawn.ts";
import type { Drawn } from "../src/drawn.ts";
import type { Happening } from "../src/watch.ts";

/** Dots along a line across the stage, by where each is. */
const drawn = (at: Record<string, number>): Drawn => ({
  dots: new Map(Object.entries(at).map(([id, x]) => [id, { x, y: 50 }])),
  stage: { width: 1000, height: 100 },
  near: 90,
});
const arriving: Happening = { what: "arriving", who: ["a"] };
const linking: Happening = { what: "linking", who: ["a", "b"] };

describe("what's seen to happen", () => {
  it("is an arrival once its dot is on the stage", () => {
    const seen = untilDrawn();
    expect(seen([arriving], drawn({}), 0)).toEqual([]);
    expect(seen([], drawn({ a: -40 }), 16)).toEqual([]);
    expect(seen([], drawn({ a: 5 }), 32)).toEqual([arriving]);
    expect(seen([], drawn({ a: 50 }), 48)).toEqual([]);
  });

  it("is a link once its two have met", () => {
    const seen = untilDrawn();
    expect(seen([linking], drawn({ a: 0, b: 400 }), 0)).toEqual([]);
    expect(seen([], drawn({ a: 100, b: 300 }), 16)).toEqual([]);
    expect(seen([], drawn({ a: 160, b: 240 }), 32)).toEqual([linking]);
  });

  it("is a link at once for two already together", () => {
    expect(untilDrawn()([linking], drawn({ a: 0, b: 60 }), 0)).toEqual([linking]);
  });

  it("is a link once its two stop short of each other, but not for being drawn again as they were", () => {
    const seen = untilDrawn();
    seen([linking], drawn({ a: 0, b: 400 }), 0);
    const still = drawn({ a: 50, b: 300 });
    expect(seen([], still, 16)).toEqual([]);
    expect(seen([], still, 17)).toEqual([]);
    expect(seen([], drawn({ a: 50.1, b: 300 }), 32)).toEqual([linking]);
  });

  it("is someone joining a group once they reach any of it", () => {
    const seen = untilDrawn();
    const joining: Happening = { what: "linking", who: ["c", "a", "b"] };
    expect(seen([joining], drawn({ a: 0, b: 60, c: 500 }), 0)).toEqual([]);
    expect(seen([], drawn({ a: 0, b: 60, c: 140 }), 16)).toEqual([joining]);
  });

  it("doesn't wait for another who is still on their way to the group", () => {
    const joining: Happening = { what: "linking", who: ["c", "a", "b"] };
    expect(untilDrawn()([joining], drawn({ a: 0, b: 900, c: 60 }), 0)).toEqual([joining]);
  });

  it("is nothing for what wasn't drawn in time", () => {
    const seen = untilDrawn();
    seen([arriving], drawn({ a: -40 }), 0);
    expect(seen([], drawn({ a: -40 }), 3000)).toEqual([]);
    expect(seen([], drawn({ a: 50 }), 3016)).toEqual([]);
  });
});
