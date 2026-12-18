import { describe, expect, it } from "vite-plus/test";
import { phoneSummary } from "./phoneSummary.ts";

describe("phoneSummary", () => {
  it("counts every phone and averages only those with a valence", () => {
    const summary = phoneSummary([
      { id: "a", v: 1 },
      { id: "b", v: -0.5 },
      { id: "c", v: null },
    ]);
    expect(summary).toEqual({ mean: 0.25, phones: 3 });
  });

  it("has no mean when no phone is sending a valence", () => {
    expect(phoneSummary([{ id: "a", v: null }]).mean).toBeNull();
    expect(phoneSummary([]).mean).toBeNull();
  });
});
