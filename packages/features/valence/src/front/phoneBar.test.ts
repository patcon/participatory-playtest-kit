import { describe, expect, it } from "vite-plus/test";
import { valenceColor } from "../remote/lib/valenceColor.ts";
import { barLook } from "./phoneBar.ts";
import { phoneRow } from "./phoneSummary.ts";

const YELLOW = valenceColor(null, true);

describe("barLook", () => {
  it("fades out a lifted finger where it last was, in the idle yellow", () => {
    expect(barLook(phoneRow("a", null, "idle"), 0.6)).toEqual({
      color: YELLOW,
      shown: false,
      v: 0.6,
    });
  });

  it("keeps an idle phone that still has a valence, in the idle yellow", () => {
    expect(barLook(phoneRow("a", -0.5, "idle"), -0.5)).toEqual({
      color: YELLOW,
      shown: true,
      v: -0.5,
    });
  });

  it("shows an active phone's valence in its own colour", () => {
    expect(barLook(phoneRow("a", 0.25, "active"), 0.1)).toEqual({
      color: valenceColor(0.25),
      shown: true,
      v: 0.25,
    });
  });

  it("forgets where a phone back at the start screen was", () => {
    expect(barLook(phoneRow("a", 0.5, "arrived"), 0.5)).toMatchObject({ shown: false, v: 0 });
  });
});
