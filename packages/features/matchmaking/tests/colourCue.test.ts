import { describe, expect, it } from "vite-plus/test";
import { seededRng } from "../src/matching/rng.ts";
import { assignColours, PALETTE } from "../src/cues/colour/colourCue.ts";

describe("assignColours", () => {
  it("gives every group a different colour, up to the size of the palette", () => {
    const colours = assignColours(PALETTE.length, seededRng(1));
    expect(colours).toHaveLength(PALETTE.length);
    expect(new Set(colours.map((c) => c.name)).size).toBe(PALETTE.length);
  });

  it("repeats colours only once the palette runs out", () => {
    const colours = assignColours(PALETTE.length + 3, seededRng(2));
    expect(colours).toHaveLength(PALETTE.length + 3);
    expect(new Set(colours.slice(0, PALETTE.length).map((c) => c.name)).size).toBe(PALETTE.length);
  });

  it("gives no colours to no groups", () => {
    expect(assignColours(0, seededRng(1))).toEqual([]);
  });
});
