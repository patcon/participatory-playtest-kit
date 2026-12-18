import { describe, expect, it } from "vite-plus/test";
import { phoneRow, phoneSummary } from "./phoneSummary.ts";

describe("phoneSummary", () => {
  it("counts every phone and the idle ones, and averages only those with a valence", () => {
    const summary = phoneSummary([
      phoneRow("a", 1, "active"),
      phoneRow("b", -0.5, "idle"),
      phoneRow("c", null, "idle"),
      phoneRow("d", undefined, "arrived"),
    ]);
    expect(summary).toEqual({ idle: 2, mean: 0.25, phones: 4 });
  });

  it("has no mean when no phone is sending a valence", () => {
    expect(phoneSummary([phoneRow("a", null, undefined)]).mean).toBeNull();
    expect(phoneSummary([]).mean).toBeNull();
  });
});

describe("phoneRow", () => {
  it("gives a phone back at the start screen no valence, whatever it last sent", () => {
    expect(phoneRow("a", 0.5, "arrived")).toEqual({ activity: "arrived", id: "a", v: null });
  });

  it("keeps the valence of a phone that hasn't said what it's doing, or is idle", () => {
    expect(phoneRow("a", 0.5, undefined)).toEqual({ activity: null, id: "a", v: 0.5 });
    expect(phoneRow("a", 0.5, "idle").v).toBe(0.5);
  });

  it("has no valence for a phone that has only said it's here", () => {
    expect(phoneRow("a", undefined, "active").v).toBeNull();
  });
});
