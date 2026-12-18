import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_SETTINGS, valence, ValenceSettingsSchema } from "../src/feature.ts";

const context = { present: new Set<string>() };

describe("valence's settings", () => {
  it("tint idle phones by default", () => {
    expect(valence.views.participant(valence.initial, "a", context).tintWhenIdle).toBe(true);
    expect(DEFAULT_SETTINGS.tintWhenIdle).toBe(true);
  });

  it("read settings saved before the tint existed as tinting, keeping the rest", () => {
    const saved = { settings: { axisLabels: null, detection: "touch" as const } };
    expect(valence.views.participant(saved, "a", context)).toEqual({
      axisLabels: null,
      detection: "touch",
      levels: 201,
      tintWhenIdle: true,
    });
    expect(valence.views.emcee(saved, context).tintWhenIdle).toBe(true);
  });

  it("send steps of 0.01 by default, and read settings saved before the resolution existed so", () => {
    expect(DEFAULT_SETTINGS.levels).toBe(201);
    const saved = { settings: { axisLabels: null, detection: null, tintWhenIdle: false } };
    expect(valence.views.participant(saved, "a", context).levels).toBe(201);
  });

  it("take a count of two or more levels, or null for full precision, and nothing else", () => {
    for (const levels of [2, 3, 21, null]) {
      expect(ValenceSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, levels }).success).toBe(true);
    }
    for (const levels of [1, 0, 2.5, "full", undefined]) {
      expect(ValenceSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, levels }).success).toBe(false);
    }
  });

  it("keep the tint off once the emcee turns it off", () => {
    const off = { settings: { ...DEFAULT_SETTINGS, tintWhenIdle: false } };
    expect(valence.views.participant(off, "a", context).tintWhenIdle).toBe(false);
  });

  it("need the tint in what the emcee sends", () => {
    expect(ValenceSettingsSchema.safeParse({ axisLabels: null, detection: null }).success).toBe(
      false,
    );
    expect(ValenceSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });
});
