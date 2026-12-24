import { expect, test } from "vite-plus/test";
import { linesOf } from "./lines.ts";
import { asideOf, clampDrag, placeOf } from "./reorder.ts";

/** A tall row over two short ones, 10 apart. */
const BOXES = [
  { top: 0, height: 100 },
  { top: 110, height: 40 },
  { top: 160, height: 40 },
];

test("a dragged row takes the place of each row whose middle its leading edge crosses", () => {
  expect(placeOf(BOXES, 2, 0)).toBe(2);
  expect(placeOf(BOXES, 2, -25)).toBe(2);
  expect(placeOf(BOXES, 2, -35)).toBe(1);
  expect(placeOf(BOXES, 2, -115)).toBe(0);
  expect(placeOf(BOXES, 0, 35)).toBe(1);
  expect(placeOf(BOXES, 0, 85)).toBe(2);
});

test("a drag stops at the list's ends, where it reaches the first and last places", () => {
  expect(clampDrag(BOXES, 2, -500)).toBe(-160);
  expect(clampDrag(BOXES, 0, 500)).toBe(100);
  expect(clampDrag(BOXES, 1, 20)).toBe(20);
  expect(placeOf(BOXES, 2, clampDrag(BOXES, 2, -500))).toBe(0);
  expect(placeOf(BOXES, 0, clampDrag(BOXES, 0, 500))).toBe(2);
});

test("the rows between step aside", () => {
  expect([0, 1, 2].map((i) => asideOf(i, 0, 1, 110))).toEqual([0, -110, 0]);
  expect([0, 1, 2].map((i) => asideOf(i, 2, 0, 50))).toEqual([50, 50, 0]);
});

test("a pasted list is its lines, without the empty ones", () => {
  expect(linesOf("One\r\n\n  Two \n")).toEqual(["One", "Two"]);
  expect(linesOf("Just one\n")).toEqual(["Just one"]);
});
