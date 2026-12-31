import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_SOUNDS, SoundChoicesSchema } from "../src/settings.ts";

describe("the emcee's choices", () => {
  it("can be a sound or none for each, and starts with Wood, None and Meet", () => {
    expect(DEFAULT_SOUNDS).toEqual({ arriving: "wood", leaving: "none", linking: "meet" });
    const none = { arriving: "none", leaving: "none", linking: "none" };
    expect(SoundChoicesSchema.parse(none)).toEqual(none);
  });

  it("refuses a sound that's for something else", () => {
    expect(SoundChoicesSchema.safeParse({ ...DEFAULT_SOUNDS, arriving: "meet" }).success).toBe(
      false,
    );
  });
});
