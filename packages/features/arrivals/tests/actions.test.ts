import { describe, expect, it } from "vite-plus/test";
import { EmceeActionSchema, ParticipantActionSchema } from "../src/feature.ts";

describe("the emcee's actions", () => {
  it.each([
    { phase: "activity", type: "phase" },
    { type: "reset" },
    { source: "connected", type: "source" },
    { soundBeforeJoin: false, type: "soundBeforeJoin" },
    { sound: "jungle", type: "sound" },
    { showNumbers: false, type: "showNumbers" },
    { type: "visual", visual: "sundownLightning" },
    { threshold: 30, type: "threshold" },
  ])("reads %j", (action) => {
    expect(EmceeActionSchema.parse(action)).toEqual(action);
  });

  it.each([
    { threshold: 0, type: "threshold" },
    { threshold: 2.5, type: "threshold" },
    { threshold: 1001, type: "threshold" },
    { type: "ready" },
    { type: "restart" },
    { type: "next" },
    { phase: "lobby", type: "phase" },
    { source: "everyone", type: "source" },
    { soundBeforeJoin: "yes", type: "soundBeforeJoin" },
    { sound: "rainforest", type: "sound" },
    { sound: "orchestraTuning", type: "sound" },
    { type: "visual", visual: "strobe" },
    { showNumbers: "no", type: "showNumbers" },
  ])("rejects %j", (action) => {
    expect(EmceeActionSchema.safeParse(action).success).toBe(false);
  });
});

describe("a participant's actions", () => {
  it("reads ready, and nothing else", () => {
    expect(ParticipantActionSchema.parse({ type: "ready" })).toEqual({ type: "ready" });
    expect(ParticipantActionSchema.safeParse({ type: "next" }).success).toBe(false);
    expect(ParticipantActionSchema.safeParse({ type: "reset" }).success).toBe(false);
  });
});
