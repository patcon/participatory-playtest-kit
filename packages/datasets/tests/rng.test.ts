import { describe, expect, it } from "vite-plus/test";
import { seededRng } from "../src/rng.ts";

describe("seededRng", () => {
  it("gives the same numbers for the same seed, in [0, 1)", () => {
    const a = seededRng(7);
    const b = seededRng(7);
    const draws = Array.from({ length: 100 }, () => a());
    expect(draws).toEqual(Array.from({ length: 100 }, () => b()));
    expect(draws.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(seededRng(8)()).not.toBe(draws[0]);
  });
});
