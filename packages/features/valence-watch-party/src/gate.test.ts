import { expect, test } from "vite-plus/test";
import { CLOSED, isEnough, neededTouches, shouldPlay, stepGate } from "./gate.ts";

test.each([
  [10, 80, 8],
  [100, 7, 7],
  [3, 80, 3],
  [1, 5, 1],
  [7, 100, 7],
  [0, 80, 1],
])("of %i people at %i%, %i must touch", (here, percent, needed) => {
  expect(neededTouches(here, percent)).toBe(needed);
});

test("enough is as many as needed, and never in an empty room", () => {
  expect(isEnough(7, 10, 80)).toBe(false);
  expect(isEnough(8, 10, 80)).toBe(true);
  expect(isEnough(0, 0, 80)).toBe(false);
});

test("enough plays at once; too few pause it only after a second", () => {
  const open = stepGate(CLOSED, true, 0);
  expect(open.open).toBe(true);
  const short = stepGate(open, false, 5000);
  expect(short.open).toBe(true);
  expect(stepGate(short, false, 5999).open).toBe(true);
  expect(stepGate(short, false, 6000).open).toBe(false);
});

test("a brief lift starts the second again", () => {
  const lifted = stepGate(stepGate(CLOSED, true, 0), false, 1000);
  const back = stepGate(lifted, true, 1500);
  const again = stepGate(back, false, 1800);
  expect(stepGate(again, false, 2500).open).toBe(true);
  expect(stepGate(again, false, 2800).open).toBe(false);
});

test("too few from the start never play", () => {
  expect(stepGate(CLOSED, false, 0).open).toBe(false);
});

test("an override wins at once, either way, and touch decides again without it", () => {
  const open = stepGate(CLOSED, true, 0);
  expect(shouldPlay(CLOSED, "play")).toBe(true);
  expect(shouldPlay(open, "pause")).toBe(false);
  expect(shouldPlay(open, null)).toBe(true);
  expect(shouldPlay(CLOSED, null)).toBe(false);
});
