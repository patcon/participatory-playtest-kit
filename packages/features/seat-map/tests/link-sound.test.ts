import { describe, expect, it } from "vite-plus/test";
import { linkListener } from "../src/sound/link.ts";

describe("the front's link sound", () => {
  it("is silent for links there at first, then plays once for each new one", () => {
    const heard = linkListener();
    expect(heard(["a|b", "b|c"])).toEqual([]);
    expect(heard(["a|b", "b|c", "c|d"])).toEqual([0]);
    expect(heard(["a|b", "b|c", "c|d"])).toEqual([]);
  });

  it("plays for the first link of an empty room, and again after a reset", () => {
    const heard = linkListener();
    heard([]);
    expect(heard(["a|b"])).toHaveLength(1);
    expect(heard([])).toEqual([]);
    expect(heard(["a|b"])).toHaveLength(1);
  });

  it("plays only a few of many made at once, one after another", () => {
    const heard = linkListener();
    heard([]);
    const waits = heard(Array.from({ length: 40 }, (_, i) => `${i}|x`));
    expect(waits).toHaveLength(4);
    expect(new Set(waits).size).toBe(4);
  });
});
