import { describe, expect, it } from "vite-plus/test";
import { createReporter } from "./report.ts";

describe("createReporter", () => {
  it("says where the finger is, its valence and that it's active, then only what changes", () => {
    const report = createReporter();
    expect(report({ x: 0.95, y: 0.05 }, 201)).toEqual({
      touch: { x: 0.95, y: 0.05 },
      valence: 1,
      activity: "active",
    });
    expect(report({ x: 0.95, y: 0.05 }, 201)).toEqual({});
    // Along the line of one valence, only the place changes.
    expect(report({ x: 0.96, y: 0.04 }, 201)).toEqual({ touch: { x: 0.96, y: 0.04 } });
  });

  it("has no place or valence, and is idle, with the finger lifted", () => {
    const report = createReporter();
    report({ x: 0.5, y: 0.5 }, 201);
    expect(report(null, 201)).toEqual({ touch: null, valence: null, activity: "idle" });
    expect(report(null, 201)).toEqual({});
  });

  it("snaps the valence to the emcee's levels, not the place", () => {
    const report = createReporter();
    expect(report({ x: 0.9, y: 0.2 }, 3)).toEqual({
      touch: { x: 0.9, y: 0.2 },
      valence: 1,
      activity: "active",
    });
  });
});
