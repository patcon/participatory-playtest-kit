import { describe, expect, it } from "vite-plus/test";
import { formatValence, valenceColor, valenceRgb } from "./valenceColor.ts";

function oklch(color: string) {
  const match = /^oklch\((\S+) (\S+) (\S+)\)$/.exec(color);
  if (!match) {
    throw new Error(`not oklch: ${color}`);
  }
  return { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]) };
}

describe("valenceColor", () => {
  it("runs to red at −1 and green at +1", () => {
    expect(oklch(valenceColor(-1))).toEqual({ l: 0.577, c: 0.215, h: 27 });
    expect(oklch(valenceColor(1))).toEqual({ l: 0.627, c: 0.17, h: 149 });
  });

  it("is a dark grey at 0, not black", () => {
    const zero = oklch(valenceColor(0));
    expect(zero.c).toBe(0);
    expect(zero.l).toBeGreaterThan(0.3);
  });

  it("takes its side's hue from the smallest valence", () => {
    expect(oklch(valenceColor(-0.05)).h).toBe(27);
    expect(oklch(valenceColor(0.05)).h).toBe(149);
    expect(oklch(valenceColor(0.1)).c).toBeGreaterThan(0.04);
  });

  it("gets lighter and more saturated the further out, on each side", () => {
    for (const sign of [-1, 1]) {
      const steps = [0, 0.1, 0.3, 0.6, 1].map((a) => oklch(valenceColor(sign * a)));
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i].l).toBeGreaterThan(steps[i - 1].l);
        expect(steps[i].c).toBeGreaterThanOrEqual(steps[i - 1].c);
      }
    }
  });

  it("holds the ends past ±1", () => {
    expect(valenceColor(2)).toBe(valenceColor(1));
    expect(valenceColor(-2)).toBe(valenceColor(-1));
  });

  it("is grey when it can’t tell", () => {
    expect(valenceColor(null)).toBe("rgb(115 115 115)");
  });

  it("is the idle badge\u2019s yellow when idle, whatever the valence", () => {
    const idle = valenceColor(1, true);
    expect(idle).toBe("oklch(81.5% 0.197 76)");
    expect(valenceColor(-1, true)).toBe(idle);
    expect(valenceColor(null, true)).toBe(idle);
  });
});

describe("formatValence", () => {
  it("signs it to two decimals, or shows a dot", () => {
    expect(formatValence(0.5)).toBe("+0.50");
    expect(formatValence(-0.25)).toBe("−0.25");
    expect(formatValence(null)).toBe("---");
  });
});

describe("valenceRgb", () => {
  it("is valenceColor's colour in sRGB: red-600 and green-600 at the ends, grey at 0, the idle yellow", () => {
    // Tailwind's red-600 (#dc2626) and green-600 (#16a34a), within rounding of their OKLCH.
    expect(valenceRgb(-1).map((c, i) => Math.abs(c - [0xdc, 0x26, 0x26][i]))).toSatisfy(
      (d: Array<number>) => d.every((x) => x <= 3),
    );
    expect(valenceRgb(1).map((c, i) => Math.abs(c - [0x16, 0xa3, 0x4a][i]))).toSatisfy(
      (d: Array<number>) => d.every((x) => x <= 3),
    );
    const [r, g, b] = valenceRgb(0);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(valenceRgb(null)).toEqual([115, 115, 115]);
    const [yr, yg, yb] = valenceRgb(0.5, { idle: true });
    expect(yr).toBeGreaterThan(yb + 100);
    expect(yg).toBeGreaterThan(yb + 50);
  });

  it("is white at 0 with zero white, paler than grey's on the way to the same ends", () => {
    expect(valenceRgb(0, { zero: "white" })).toEqual([255, 255, 255]);
    expect(valenceRgb(-1, { zero: "white" })).toEqual(valenceRgb(-1));
    expect(valenceRgb(1, { zero: "white" })).toEqual(valenceRgb(1));
    const [r, g] = valenceRgb(-0.2, { zero: "white" });
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(valenceRgb(-0.2)[1]);
  });
});

describe("valenceRgb, linear", () => {
  it("shares the eased ends and middle", () => {
    for (const v of [-1, 0, 1]) {
      expect(valenceRgb(v, { easing: "linear" })).toEqual(valenceRgb(v));
    }
  });

  it("is halfway to an end at ±0.5, where eased is nearly there", () => {
    const [zero, end, half, eased] = [0, 1, 0.5, 0.5].map((v, i) =>
      valenceRgb(v, { zero: "white", easing: i === 3 ? "eased" : "linear" }),
    );
    // Green's red channel falls from white's 255 towards the end's, by half linearly.
    const share = (rgb: [number, number, number]) => (zero[0] - rgb[0]) / (zero[0] - end[0]);
    expect(share(half)).toBeGreaterThan(0.3);
    expect(share(half)).toBeLessThan(0.7);
    expect(share(eased)).toBeGreaterThan(share(half));
  });
});
