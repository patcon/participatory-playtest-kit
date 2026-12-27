import { Box } from "tldraw";
import { expect, test } from "vite-plus/test";
import { nudge, onBoard } from "../src/board.ts";
import { BOARD } from "../src/feature.ts";

test("a span over either edge moves back to it, and one inside stays", () => {
  expect(nudge(10, 60, 100)).toBe(0);
  expect(nudge(-30, 20, 100)).toBe(30);
  expect(nudge(80, 130, 100)).toBe(-30);
});

test("a span too long for the board starts at its edge", () => {
  expect(nudge(-50, 250, 100)).toBe(50);
  expect(nudge(20, 320, 100)).toBe(-20);
});

test("the front fits no more than the board, however far a drawing reaches", () => {
  const huge = onBoard(new Box(-50_000, 100, 100_000, 90_000));
  expect(huge?.toJson()).toEqual({ x: 0, y: 100, w: BOARD.width, h: BOARD.height - 100 });
  expect(onBoard(new Box(10, 20, 30, 40))?.toJson()).toEqual({ x: 10, y: 20, w: 30, h: 40 });
  expect(onBoard(new Box(5000, 5000, 10, 10))).toBeUndefined();
});
