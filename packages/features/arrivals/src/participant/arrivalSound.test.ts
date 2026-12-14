import { describe, expect, it } from "vite-plus/test";
import { noteCue } from "./arrivalSound.ts";

describe("noteCue", () => {
  it("follows while people arrive, and carries on into a climb from Arriving", () => {
    expect(noteCue("arriving", null)).toBe("follow");
    expect(noteCue("climb", "arriving")).toBe("follow");
    expect(noteCue("climb", "climb")).toBe("follow");
  });

  it("starts over after the finale or the activity, rather than gliding back", () => {
    expect(noteCue("climb", "finale")).toBe("restart");
    expect(noteCue("climb", "activity")).toBe("restart");
    expect(noteCue("arriving", "finale")).toBe("restart");
  });

  it("plays the finale once, and lets it ring out into the activity", () => {
    expect(noteCue("finale", "climb")).toBe("finale");
    expect(noteCue("finale", "finale")).toBe("none");
    expect(noteCue("activity", "finale")).toBe("none");
  });

  it("stays silent for a phone that starts on the activity", () => {
    expect(noteCue("activity", null)).toBe("silence");
    expect(noteCue("activity", "activity")).toBe("none");
  });
});
