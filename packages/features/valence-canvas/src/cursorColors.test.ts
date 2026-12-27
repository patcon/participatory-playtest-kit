import { valenceColor } from "@workspace/valence/parts";
import { expect, it } from "vite-plus/test";
import { createCursorColors } from "./cursorColors.ts";

const FRAME = 1 / 60;

it("starts a cursor at its valence's colour, and fades it to the next level's through those between", () => {
  const colors = createCursorColors();
  expect(colors(new Map([["a", -1]]), FRAME).get("a")).toBe(valenceColor(-1));
  const up = new Map([["a", 1]]);
  const seen = Array.from({ length: 60 }, () => colors(up, FRAME).get("a"));
  expect(seen[0]).not.toBe(valenceColor(-1));
  expect(seen[0]).not.toBe(valenceColor(1));
  expect(seen.at(-1)).toBe(valenceColor(1));
  expect(new Set(seen).size).toBeGreaterThan(5);
});

it("gives the same map while no colour changes, so nothing's drawn for it", () => {
  const colors = createCursorColors();
  const first = colors(new Map([["a", 0]]), FRAME);
  expect(colors(new Map([["a", 0]]), FRAME)).toBe(first);
});

it("forgets a lifted finger, which comes back at its new colour rather than fading from its old", () => {
  const colors = createCursorColors();
  colors(new Map([["a", -1]]), FRAME);
  expect(colors(new Map([["a", null]]), FRAME).has("a")).toBe(false);
  expect(colors(new Map([["a", 1]]), FRAME).get("a")).toBe(valenceColor(1));
});
