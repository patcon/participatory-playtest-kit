import { describe, expect, it } from "vite-plus/test";
import { stableCodes } from "../src/index.ts";

const codes = (entries: Record<string, number>) => new Map(Object.entries(entries));
const plain = (map: ReadonlyMap<string, number>) => Object.fromEntries(map);

describe("stableCodes", () => {
  it("gives each cluster the code of the previous one it shares most with", () => {
    const previous = codes({ a: 0, b: 0, c: 1, d: 1, e: 2 });
    const next = codes({ a: 2, b: 2, c: 0, d: 0, e: 1 });
    expect(plain(stableCodes(previous, next))).toEqual(plain(previous));
  });

  it("follows the majority when members move", () => {
    const previous = codes({ a: 0, b: 0, c: 0, d: 1, e: 1, f: 1 });
    // c moves to d and e's cluster; f leaves; g arrives with a and b.
    const next = codes({ a: 1, b: 1, g: 1, c: 0, d: 0, e: 0 });
    expect(plain(stableCodes(previous, next))).toEqual({ a: 0, b: 0, g: 0, c: 1, d: 1, e: 1 });
  });

  it("keeps the code for the larger half of a split and gives the other an unused one", () => {
    const previous = codes({ a: 0, b: 0, c: 0, d: 0, e: 0, x: 1, y: 2 });
    const next = codes({ a: 0, b: 0, c: 0, d: 1, e: 1, x: 2, y: 3 });
    expect(plain(stableCodes(previous, next))).toEqual({
      a: 0,
      b: 0,
      c: 0,
      d: 3,
      e: 3,
      x: 1,
      y: 2,
    });
  });

  it("never hands a new cluster the code of a group that just went away", () => {
    const previous = codes({ a: 0, b: 0, c: 1, d: 1 });
    const next = codes({ a: 0, b: 0, e: 1, f: 1 });
    expect(plain(stableCodes(previous, next))).toEqual({ a: 0, b: 0, e: 2, f: 2 });
  });

  it("keeps the next codes, packed from 0, with nothing before", () => {
    const next = codes({ a: 0, b: 1, c: 1 });
    expect(plain(stableCodes(new Map(), next))).toEqual(plain(next));
  });

  it("matches each previous code to one cluster at most", () => {
    const previous = codes({ a: 0, b: 0, c: 0, d: 0 });
    const next = codes({ a: 0, b: 0, c: 1, d: 1 });
    const out = stableCodes(previous, next);
    expect(out.get("a")).toBe(out.get("b"));
    expect(out.get("c")).toBe(out.get("d"));
    expect(out.get("a")).not.toBe(out.get("c"));
    expect([out.get("a"), out.get("c")]).toContain(0);
  });
});
