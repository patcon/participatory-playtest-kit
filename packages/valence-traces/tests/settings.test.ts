import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_TRACES_SETTINGS, TracesSettingsSchema } from "../src/settings.ts";

describe("trace settings", () => {
  it("accepts the defaults", () => {
    expect(TracesSettingsSchema.parse(DEFAULT_TRACES_SETTINGS)).toEqual(DEFAULT_TRACES_SETTINGS);
  });

  it("rejects an unknown geometry, an opacity past 1 and a trail past the longest", () => {
    const bad = [
      { ...DEFAULT_TRACES_SETTINGS, geometry: "spiral" },
      {
        ...DEFAULT_TRACES_SETTINGS,
        style: {
          ...DEFAULT_TRACES_SETTINGS.style,
          opacity: { ...DEFAULT_TRACES_SETTINGS.style.opacity, edge: 2 },
        },
      },
      { ...DEFAULT_TRACES_SETTINGS, trailSeconds: 301 },
    ];
    for (const settings of bad) {
      expect(TracesSettingsSchema.safeParse(settings).success).toBe(false);
    }
  });
});
