import { TICK_MS, seededRng } from "@workspace/simulator";
import { expect, test } from "vite-plus/test";
import type { Stroke } from "../src/headless.ts";
import { AREA, REST_MS, scribbler } from "../src/simulation/scribbler.ts";

function drawnIn(ms: number, seed: number): Array<{ t: number; stroke: Stroke }> {
  const { act } = scribbler(seededRng(seed), "sim-a");
  const drawn: Array<{ t: number; stroke: Stroke }> = [];
  for (let t = 0; t <= ms; t += TICK_MS) {
    drawn.push(...act(t, t).map((stroke) => ({ t, stroke })));
  }
  return drawn;
}

test("a sim draws one line at a time, each growing from where it began until it's done", () => {
  const drawn = drawnIn(60_000, 1);
  const lines = Map.groupBy(drawn, ({ stroke }) => stroke.id);
  expect(lines.size).toBeGreaterThan(5);
  for (const line of [...lines.values()].slice(0, -1)) {
    const lengths = line.map(({ stroke }) => stroke.points.length);
    expect(lengths).toEqual([...new Set(lengths)].toSorted((a, b) => a - b));
    expect(line.map(({ stroke }) => stroke.done)).toEqual(
      line.map((_, i) => i === line.length - 1),
    );
    expect(Math.abs(line[0].stroke.x)).toBeLessThanOrEqual(AREA.width / 2);
    expect(Math.abs(line[0].stroke.y)).toBeLessThanOrEqual(AREA.height / 2);
  }
  expect(new Set(drawn.map(({ stroke }) => stroke.color)).size).toBe(1);
});

test("it rests between lines", () => {
  const drawn = drawnIn(60_000, 2);
  const rests = drawn.flatMap(({ t, stroke }, i) => {
    const next = drawn[i + 1];
    return stroke.done && next ? [next.t - t] : [];
  });
  expect(rests.length).toBeGreaterThan(5);
  expect(rests.every((ms) => ms >= REST_MS.min && ms <= REST_MS.max + TICK_MS)).toBe(true);
});
