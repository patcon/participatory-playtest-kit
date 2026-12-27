import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { POKE_GAP_MS, pokes } from "../src/lib/poke.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A poke that notes what it said, and how many ms in. */
function poker() {
  const start = Date.now();
  const said: Array<[ms: number, poking: boolean]> = [];
  return { said, ...pokes((poking) => said.push([Date.now() - start, poking])) };
}

test("a poke lasts exactly as long as the press", () => {
  const { said, press, release } = poker();
  press();
  vi.advanceTimersByTime(90);
  release();
  vi.advanceTimersByTime(200);
  press();
  vi.advanceTimersByTime(5000);
  release();
  expect(said).toEqual([
    [0, true],
    [90, false],
    [290, true],
    [5290, false],
  ]);
});

test("taps too quick for the room's batches are spread out, in order, and none is lost", () => {
  const { said, press, release } = poker();
  for (let tap = 0; tap < 2; tap++) {
    press();
    vi.advanceTimersByTime(20);
    release();
    vi.advanceTimersByTime(20);
  }
  vi.advanceTimersByTime(1000);
  expect(said).toEqual([
    [0, true],
    [POKE_GAP_MS, false],
    [POKE_GAP_MS * 2, true],
    [POKE_GAP_MS * 3, false],
  ]);
});

test("stopping ends it at once, and says nothing after", () => {
  const { said, press, release, stop } = poker();
  press();
  release();
  press();
  stop();
  vi.advanceTimersByTime(1000);
  expect(said).toEqual([
    [0, true],
    [0, false],
  ]);
});
