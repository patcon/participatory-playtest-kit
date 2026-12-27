import { expect, it } from "vite-plus/test";
import { createReporter } from "./report.ts";

it("says each place as it's sent, and the lift, and nothing twice", () => {
  const report = createReporter();
  expect(report(null)).toEqual({ touch: null });
  expect(report(null)).toBeUndefined();
  expect(report({ x: 0.12345, y: 1.2 })).toEqual({ touch: { x: 0.123, y: 1 } });
  expect(report({ x: 0.1234, y: 1 })).toBeUndefined();
  expect(report(null)).toEqual({ touch: null });
});
