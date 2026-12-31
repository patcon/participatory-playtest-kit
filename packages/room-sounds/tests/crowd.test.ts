import { describe, expect, it } from "vite-plus/test";
import { crowd } from "../src/crowd.ts";

describe("sounds close together", () => {
  it("plays one alone at its full loudness", () => {
    expect(crowd()(10)).toBe(1);
  });

  it("leaves out one almost on top of the last, rather than play it late", () => {
    const loudness = crowd();
    loudness(0);
    expect(loudness(0)).toBe(0);
    expect(loudness(0.03)).toBe(0);
    expect(loudness(0.1)).toBe(1);
  });

  it("quietens a rush, and is loud again after it", () => {
    const loudness = crowd();
    const rush = Array.from({ length: 8 }, (_, i) => loudness(i * 0.1));
    expect(rush.at(-1)).toBeCloseTo(0.5);
    expect(loudness(5)).toBe(1);
  });
});
