import { expect, test } from "vite-plus/test";
import { HOLD_MS, holdStep } from "./hold.ts";

test("a held button starts with a tap's jump, and goes further the longer it's held", () => {
  const steps = [HOLD_MS, 2500, 5000, 60_000].map(holdStep);
  expect(steps).toEqual([10, 30, 60, 60]);
});
