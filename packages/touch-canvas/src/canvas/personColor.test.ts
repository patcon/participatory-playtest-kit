import { expect, test } from "vite-plus/test";
import { personColor } from "./personColor.ts";

test("a person keeps their colour, and people's colours are spread all round the wheel", () => {
  expect(personColor("ann")).toBe(personColor("ann"));
  const hues = Array.from({ length: 100 }, (_, i) =>
    Number(/hsl\((\d+)/.exec(personColor(`sim-${i}`))?.[1]),
  );
  const sixths = new Set(hues.map((hue) => Math.floor(hue / 60)));
  expect(sixths.size).toBe(6);
  expect(new Set(hues).size).toBeGreaterThan(60);
});
