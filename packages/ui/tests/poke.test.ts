import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { POKE_MS, pokes } from "../src/lib/poke.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function poker() {
  const said: Array<boolean> = [];
  return { said, ...pokes((poking) => said.push(poking)) };
}

test("a tap shows long enough to be spotted", () => {
  const { said, press, release } = poker();
  press();
  vi.advanceTimersByTime(80);
  release();
  vi.advanceTimersByTime(POKE_MS - 81);
  expect(said).toEqual([true]);
  vi.advanceTimersByTime(1);
  expect(said).toEqual([true, false]);
});

test("a hold lasts until it's let go", () => {
  const { said, press, release } = poker();
  press();
  vi.advanceTimersByTime(POKE_MS * 20);
  expect(said).toEqual([true]);
  release();
  vi.advanceTimersByTime(0);
  expect(said).toEqual([true, false]);
});

test("pressing again soon after a tap keeps it lit, without a blink", () => {
  const { said, press, release } = poker();
  press();
  release();
  vi.advanceTimersByTime(POKE_MS / 2);
  press();
  vi.advanceTimersByTime(POKE_MS * 3);
  expect(said).toEqual([true]);
});

test("stopping ends it at once, and says so only once", () => {
  const { said, press, release, stop } = poker();
  press();
  release();
  stop();
  vi.advanceTimersByTime(POKE_MS * 2);
  expect(said).toEqual([true, false]);
});
