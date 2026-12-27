import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createPacer } from "./pacer.ts";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createPacer", () => {
  it("runs the first at once and the last once it may, skipping those between", () => {
    const ran: Array<number> = [];
    const pace = createPacer(50);
    for (const i of [1, 2, 3]) {
      pace(() => ran.push(i));
    }
    expect(ran).toEqual([1]);
    vi.advanceTimersByTime(49);
    expect(ran).toEqual([1]);
    vi.advanceTimersByTime(1);
    expect(ran).toEqual([1, 3]);
    // The last one counts towards the pace too.
    pace(() => ran.push(4));
    expect(ran).toEqual([1, 3]);
    vi.advanceTimersByTime(50);
    expect(ran).toEqual([1, 3, 4]);
    vi.advanceTimersByTime(50);
    pace(() => ran.push(5));
    expect(ran).toEqual([1, 3, 4, 5]);
  });
});
