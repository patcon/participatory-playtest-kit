import { describe, expect, it } from "vite-plus/test";
import { followGain } from "./deepNote.ts";

describe("followGain", () => {
  it("is silent in an empty room without sound before the first join", () => {
    expect(followGain(0, false)).toBe(0);
  });

  it("plays the opening quietly with it, and swells from there to the same full volume", () => {
    expect(followGain(0, true)).toBeGreaterThan(0);
    expect(followGain(0.05, true)).toBeGreaterThan(followGain(0, true));
    expect(followGain(1, true)).toBe(followGain(1, false));
  });
});
