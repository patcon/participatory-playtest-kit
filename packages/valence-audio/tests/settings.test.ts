import { describe, expect, it } from "vite-plus/test";
import { AudioChoiceSchema, defaultChoice } from "../src/settings.ts";

describe("an audio choice", () => {
  it("takes each kind with its default options", () => {
    for (const kind of ["mood-tones", "ambient", "blade-runner"] as const) {
      expect(AudioChoiceSchema.parse(defaultChoice(kind))).toEqual(defaultChoice(kind));
    }
  });

  it("starts Ambient as its preset was designed, with no arousal layer", () => {
    expect(defaultChoice("ambient").options).toMatchObject({ arousal: { source: "preset" } });
  });

  it("takes options only with their own kind, each checked", () => {
    const ambient = defaultChoice("ambient");
    for (const junk of [
      { kind: "ambient", options: defaultChoice("mood-tones").options },
      { kind: "mood-tones", options: ambient.options },
      { ...ambient, options: { ...ambient.options, tonic: 12 } },
      { ...ambient, options: { ...ambient.options, arousal: { source: "manual", value: 2 } } },
      { ...ambient, options: { ...ambient.options, arousal: { source: "infer", dark: 1 } } },
      { kind: "theremin", options: {} },
    ]) {
      expect(AudioChoiceSchema.safeParse(junk).success).toBe(false);
    }
  });
});
