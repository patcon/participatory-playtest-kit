import { describe, expect, it } from "vite-plus/test";
import { fade } from "../src/front/fade.ts";
import type { Shown } from "../src/front/fade.ts";
import { valenceRgb } from "../src/remote/lib/valenceColor.ts";

const FRAME_S = 1 / 60;
const options = { zero: "white", easing: "eased" } as const;

/** Every frame's colour over `seconds` from `from`, once its phone is at `v`. */
function frames(from: Shown, v: number | null, seconds: number, idle = false) {
  const out: Array<Shown> = [from];
  for (let t = 0; t < seconds; t += FRAME_S) {
    out.push(fade(out.at(-1), v, FRAME_S, { ...options, idle }));
  }
  return out;
}

const biggestStep = (shown: ReadonlyArray<Shown>) =>
  Math.max(
    ...shown
      .slice(1)
      .flatMap(({ rgb }, i) => rgb.map((channel, c) => Math.abs(channel - shown[i].rgb[c]))),
  );

function expectColour(shown: Shown, [r, g, b]: ReadonlyArray<number>) {
  expect(shown.rgb[0]).toBeCloseTo(r, -1);
  expect(shown.rgb[1]).toBeCloseTo(g, -1);
  expect(shown.rgb[2]).toBeCloseTo(b, -1);
}

describe("a dot's colour", () => {
  const low = fade(undefined, -1, 0, options);

  it("starts as its phone's", () => {
    expect(low.rgb).toEqual(valenceRgb(-1, options));
  });

  it("fades from −1 to +1 in small steps, by way of the colour near 0", () => {
    const shown = frames(low, 1, 1.5);
    expect(biggestStep(shown)).toBeLessThan(60);
    expectColour(shown.at(-1)!, valenceRgb(1, options));
    // Lighter on the way than at either end.
    const lightest = Math.max(...shown.map(({ rgb }) => Math.min(...rgb)));
    expect(lightest).toBeGreaterThan(Math.min(...valenceRgb(-1, options)) + 40);
    expect(lightest).toBeGreaterThan(Math.min(...valenceRgb(1, options)) + 40);
  });

  it("fades to idle, and to grey with no valence", () => {
    for (const [v, idle] of [
      [-1, true],
      [null, false],
    ] as const) {
      const shown = frames(low, v, 1.5, idle);
      expect(biggestStep(shown)).toBeLessThan(60);
      expectColour(shown.at(-1)!, valenceRgb(v, { ...options, idle }));
    }
  });
});
