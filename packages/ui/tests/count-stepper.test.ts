import { describe, expect, it } from "vite-plus/test";
import { countOf } from "../src/components/count-stepper.tsx";

describe("countOf", () => {
  it("reads a whole number in range as itself", () => {
    expect(countOf("30", 1, 50)).toBe(30);
  });

  it("clamps a whole number outside the range to its nearest end", () => {
    expect(countOf("99", 1, 50)).toBe(50);
    expect(countOf("0", 1, 50)).toBe(1);
  });

  it("refuses anything that isn't a whole number", () => {
    expect(countOf("", 1, 50)).toBeNull();
    expect(countOf("  ", 1, 50)).toBeNull();
    expect(countOf("2.5", 1, 50)).toBeNull();
    expect(countOf("abc", 1, 50)).toBeNull();
  });
});
