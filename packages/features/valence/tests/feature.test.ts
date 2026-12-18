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
      tintWhenIdle: true,
    });
    expect(valence.views.emcee(saved, context).tintWhenIdle).toBe(true);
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
