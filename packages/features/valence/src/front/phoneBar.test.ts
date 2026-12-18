import { describe, expect, it } from "vite-plus/test";
import { valenceColor } from "../remote/lib/valenceColor.ts";
import { barLook } from "./phoneBar.ts";
import { phoneRow } from "./phoneSummary.ts";

const YELLOW = valenceColor(null, true);

describe("barLook", () => {
  it("fades out a lifted finger where it's drawn, in the idle yellow", () => {
    expect(barLook(phoneRow("a", null, "idle"))).toEqual({ color: YELLOW, shown: false, to: null });
  });

  it("keeps an idle phone that still has a valence, in the idle yellow", () => {
    expect(barLook(phoneRow("a", -0.5, "idle"))).toEqual({ color: YELLOW, shown: true, to: -0.5 });
  });

  it("moves an active phone to its valence, coloured by where it's drawn", () => {
    expect(barLook(phoneRow("a", 0.25, "active"))).toEqual({ color: null, shown: true, to: 0.25 });
  });

  it("sends a phone back at the start screen to 0, hidden", () => {
    expect(barLook(phoneRow("a", 0.5, "arrived"))).toMatchObject({ shown: false, to: 0 });
  });
});
