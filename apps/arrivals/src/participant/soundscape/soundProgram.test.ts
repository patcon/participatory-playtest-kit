import { describe, expect, it } from "vite-plus/test";
import { JUNGLE } from "./jungle.ts";
import {
  callDistance,
  callFiles,
  callsPerSecond,
  crossedCues,
  curveDb,
  dbToGain,
  programFiles,
} from "./soundProgram.ts";
import type { Cue } from "./soundProgram.ts";

describe("curveDb", () => {
  const curve = [
    [0.2, -80],
    [0.6, -20],
    [1, 0],
  ];

  it("holds flat beyond its ends", () => {
    expect(curveDb(curve, 0)).toBe(-80);
    expect(curveDb(curve, 0.2)).toBe(-80);
    expect(curveDb(curve, 1.5)).toBe(0);
  });

  it("runs straight between its points", () => {
    expect(curveDb(curve, 0.4)).toBeCloseTo(-50);
    expect(curveDb(curve, 0.8)).toBeCloseTo(-10);
  });

  it("is silent with no points", () => {
    expect(dbToGain(curveDb([], 0.5))).toBe(0);
  });
});

describe("dbToGain", () => {
  it("is silent at -80 dB and below, and unity at 0 dB", () => {
    expect(dbToGain(-80)).toBe(0);
    expect(dbToGain(0)).toBe(1);
    expect(dbToGain(-6)).toBeCloseTo(0.5, 1);
  });
});

describe("calls", () => {
  it("come rarely in an empty room, and far more often in a full one", () => {
    const rate = { atEmpty: 0.1, atFull: 7.1, curve: 2 };
    expect(callsPerSecond(rate, 0)).toBeCloseTo(0.1);
    expect(callsPerSecond(rate, 0.5)).toBeCloseTo(1.85);
    expect(callsPerSecond(rate, 1)).toBeCloseTo(7.1);
  });

  it("draw from each pool once the fill reaches it", () => {
    const pools = [
      { files: ["soft"], from: 0 },
      { files: ["loud"], from: 0.35 },
    ];
    expect(callFiles(pools, 0.2)).toEqual(["soft"]);
    expect(callFiles(pools, 0.35)).toEqual(["soft", "loud"]);
  });

  it("come closer as the room fills", () => {
    const distance = { max: 1, min: 0.6, nearingWhenFull: 0.6 };
    expect(callDistance(distance, 0, 0)).toBeCloseTo(0.6);
    expect(callDistance(distance, 0, 1)).toBeCloseTo(1);
    expect(callDistance(distance, 1, 1)).toBeCloseTo(0.4);
  });
});

function cue(at: number): Cue {
  return { at, distance: 0, file: `at-${at}`, gainDb: 0, pan: 0 };
}

describe("crossedCues", () => {
  const cues = [cue(0.5), cue(0.8)];

  it("fires each cue the fill rises past, once", () => {
    expect(crossedCues(cues, 0.4, 0.6).map(({ at }) => at)).toEqual([0.5]);
    expect(crossedCues(cues, 0.5, 0.9).map(({ at }) => at)).toEqual([0.8]);
  });

  it("fires nothing as the fill falls or holds", () => {
    expect(crossedCues(cues, 0.9, 0.4)).toEqual([]);
    expect(crossedCues(cues, 0.6, 0.6)).toEqual([]);
  });
});

describe("the jungle", () => {
  it("is quiet but not silent in an empty room: crickets only", () => {
    const audible = JUNGLE.layers
      .filter((layer) => dbToGain(curveDb(layer.gain, 0)) > 0)
      .map(({ file }) => file);
    expect(audible).toEqual(["treecricket", "treecricket2", "forest"]);
  });

  it("loads each file once", () => {
    const files = programFiles(JUNGLE);
    expect(new Set(files).size).toBe(files.length);
    expect(files).toContain("thunder-clap");
  });
});
