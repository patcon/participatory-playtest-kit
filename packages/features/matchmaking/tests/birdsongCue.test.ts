import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { seededRng } from "../src/matching/rng.ts";
import { assignBirdsongs, BIRDSONG_COUNT, SPECIES_IDS } from "../src/cues/birdsong/birdsongCue.ts";

describe("assignBirdsongs", () => {
  it("gives every group a different species, up to the number of recordings", () => {
    const songs = assignBirdsongs(BIRDSONG_COUNT, seededRng(1));
    expect(new Set(songs.map((s) => s.species)).size).toBe(BIRDSONG_COUNT);
  });

  it("repeats species only once every recording is in use", () => {
    const songs = assignBirdsongs(BIRDSONG_COUNT + 2, seededRng(2));
    expect(songs).toHaveLength(BIRDSONG_COUNT + 2);
    expect(new Set(songs.slice(0, BIRDSONG_COUNT).map((s) => s.species)).size).toBe(BIRDSONG_COUNT);
  });
});

describe("recordings", () => {
  it("bundles a recording for every species", () => {
    for (const species of SPECIES_IDS) {
      const file = fileURLToPath(
        new URL(`../src/cues/birdsong/recordings/${species}.mp3`, import.meta.url),
      );
      expect(existsSync(file), file).toBe(true);
    }
  });
});
