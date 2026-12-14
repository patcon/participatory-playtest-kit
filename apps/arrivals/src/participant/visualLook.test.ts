import { describe, expect, it } from "vite-plus/test";
import { backgroundAt, inkOn } from "./visualLook.ts";

describe("backgroundAt", () => {
  it("goes black to white through grey for Dark to Light", () => {
    expect(backgroundAt("darkToLight", 0)).toEqual([0, 0, 0]);
    expect(backgroundAt("darkToLight", 0.5)).toEqual([128, 128, 128]);
    expect(backgroundAt("darkToLight", 1)).toEqual([255, 255, 255]);
  });

  it("goes from mid-sunset into night for Sundown Lightning", () => {
    expect(inkOn(backgroundAt("sundownLightning", 0))).toEqual([0, 0, 0]);
    expect(inkOn(backgroundAt("sundownLightning", 1))).toEqual([255, 255, 255]);
  });

  it("holds flat beyond the ends", () => {
    expect(backgroundAt("sundownLightning", 2)).toEqual(backgroundAt("sundownLightning", 1));
    expect(backgroundAt("sundownLightning", -1)).toEqual(backgroundAt("sundownLightning", 0));
  });
});

describe("inkOn", () => {
  it("flips at mid grey, as the canvas always has", () => {
    expect(inkOn([127, 127, 127])).toEqual([255, 255, 255]);
    expect(inkOn([128, 128, 128])).toEqual([0, 0, 0]);
  });
});
