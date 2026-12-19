import { describe, expect, it } from "vite-plus/test";
import { receive, replayAt } from "./replay.ts";

const samples = [
  { at: 1000, v: 0 },
  { at: 1050, v: 0.5 },
  { at: 1150, v: -0.5 },
];

describe("replayAt", () => {
  it("steps into and out of a gap (NaN) at the samples' moments, rather than gliding", () => {
    const gap = [
      { at: 1000, v: 0.4 },
      { at: 1100, v: Number.NaN },
      { at: 1200, v: -0.2 },
    ];
    expect(replayAt(gap, 1050)).toBe(0.4);
    expect(replayAt(gap, 1150)).toBeNaN();
    expect(replayAt(gap, 1200)).toBe(-0.2);
  });

  it("glides in a straight line between the samples around the moment", () => {
    expect(replayAt(samples, 1025)).toBeCloseTo(0.25, 10);
    expect(replayAt(samples, 1100)).toBeCloseTo(0, 10);
  });

  it("lands on a sample at its moment", () => {
    expect(replayAt(samples, 1050)).toBe(0.5);
  });

  it("holds the first sample before they start", () => {
    expect(replayAt(samples, 0)).toBe(0);
  });

  it("holds the last sample once they run out", () => {
    expect(replayAt(samples, 9999)).toBe(-0.5);
  });

  it("holds a lone sample whenever", () => {
    expect(replayAt([{ at: 1000, v: 0.3 }], 500)).toBe(0.3);
    expect(replayAt([{ at: 1000, v: 0.3 }], 1500)).toBe(0.3);
  });

  it("is 0 with no samples", () => {
    expect(replayAt([], 1000)).toBe(0);
  });
});

describe("receive", () => {
  it("starts a bar where its first valence is", () => {
    expect(replayAt(receive([], 1000, 0.4, 100), 0)).toBe(0.4);
  });

  it("glides between samples a phone streams", () => {
    const streamed = receive([{ at: 1000, v: 0 }], 1050, 0.5, 100);
    expect(replayAt(streamed, 1025)).toBeCloseTo(0.25, 10);
  });

  it("holds after a pause until the next valence arrives, then glides to it", () => {
    const resumed = receive([{ at: 1000, v: 0 }], 5000, 1, 100);
    expect(replayAt(resumed, 5000 - 100)).toBe(0);
    expect(replayAt(resumed, 5000 - 50)).toBeCloseTo(0.5, 10);
    expect(replayAt(resumed, 5000)).toBe(1);
  });
});
