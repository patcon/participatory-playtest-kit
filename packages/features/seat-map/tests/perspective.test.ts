import { describe, expect, it } from "vite-plus/test";
import { forceLayout } from "@workspace/ui/lib/force-layout";
import { LIMITS } from "../src/scrub.ts";
import { circleOnStage, inPerspective, offStage, onStage } from "../src/front/perspective.ts";

const spots = (...points: ReadonlyArray<readonly [x: number, y: number]>) => {
  const places = inPerspective(new Map(points.map(([x, y], i) => [i, { x, y }])));
  return points.map((_, i) => places.get(i)!);
};

describe("the map in perspective", () => {
  it("is narrower and smaller at the top, the same either side, and clear of the edges", () => {
    const corners = spots([0, 0], [1, 0], [1, 1], [0, 1]);
    const [topLeft, topRight, bottomRight, bottomLeft] = corners;
    expect(topRight.x - topLeft.x).toBeCloseTo((bottomRight.x - bottomLeft.x) / 2);
    expect(topLeft.x + topRight.x).toBeCloseTo(1);
    expect(topLeft.y).toBe(topRight.y);
    expect(topLeft.scale!).toBeLessThan(bottomLeft.scale!);
    for (const { x, y } of corners) {
      expect(Math.min(x, y, 1 - x, 1 - y)).toBeGreaterThan(0.05);
    }
  });

  it("draws rows closer together the further away they are", () => {
    const rows = spots([0.5, 0], [0.5, 0.25], [0.5, 0.5], [0.5, 0.75], [0.5, 1]);
    const gaps = rows.slice(1).map(({ y }, i) => y - rows[i].y);
    expect(gaps[0]).toBeGreaterThan(0);
    expect(gaps).toEqual(gaps.toSorted((a, b) => a - b));
  });

  it("keeps a straight line straight", () => {
    const [a, b, c] = spots([0.1, 0], [0.4, 0.5], [0.7, 1]);
    expect((b.x - a.x) * (c.y - a.y)).toBeCloseTo((c.x - a.x) * (b.y - a.y));
  });
});

describe("the spot on the map under a point on the stage", () => {
  const grid = [-0.25, 0, 0.3, 0.5, 1, 1.25].flatMap((x) =>
    [-0.25, 0, 0.4, 1, 1.25].map((y) => ({ x, y })),
  );

  it("is the one drawn there", () => {
    for (const place of grid) {
      const back = offStage(onStage(place))!;
      expect(back.x).toBeCloseTo(place.x);
      expect(back.y).toBeCloseTo(place.y);
    }
  });

  it.each([
    { width: 1920, height: 1080 },
    { width: 390, height: 700 },
  ])("is each person's place where the layout puts them, on a $width×$height stage", (stage) => {
    const map = new Map([
      ["a", { x: 0, y: 0 }],
      ["b", { x: 1, y: 0.2 }],
      ["c", { x: 0.4, y: 1 }],
    ]);
    const layout = forceLayout(stage);
    const nodes = [...map.keys()].map((id) => ({ id }));
    layout.update(nodes, [], "place", Math.random, inPerspective(map));
    for (const { id, targetX, targetY } of layout.simulation.nodes()) {
      const under = offStage({ x: targetX, y: targetY })!;
      expect(under.x).toBeCloseTo(map.get(id)!.x);
      expect(under.y).toBeCloseTo(map.get(id)!.y);
    }
  });

  it("is somewhere all over the stage, where even the largest circle can be drawn", () => {
    for (const x of [0, 0.25, 0.5, 0.75, 1]) {
      for (const y of [0, 0.25, 0.5, 0.75, 1]) {
        const centre = offStage({ x, y });
        expect(centre).not.toBeNull();
        const outline = circleOnStage(centre!, LIMITS.radius.max);
        expect(Math.min(...outline.map((p) => p.y))).toBeLessThanOrEqual(y);
        expect(Math.max(...outline.map((p) => p.y))).toBeGreaterThanOrEqual(y);
        expect(Math.max(...outline.map((p) => Math.abs(p.y)))).toBeLessThan(5);
      }
    }
  });

  it("is nowhere above the horizon", () => {
    expect(offStage({ x: 0.5, y: -5 })).toBeNull();
  });
});

/** How wide and tall a circle here is drawn. */
const box = (centre: { x: number; y: number }) => {
  const points = circleOnStage(centre, 0.2);
  const span = (side: "x" | "y") =>
    Math.max(...points.map((p) => p[side])) - Math.min(...points.map((p) => p[side]));
  return { width: span("x"), height: span("y") };
};

describe("a circle on the map", () => {
  it("lies on the floor: smaller far away than near, and flatter", () => {
    const [far, near] = [box({ x: 0.5, y: 0.1 }), box({ x: 0.5, y: 0.9 })];
    expect(far.width).toBeLessThan(near.width);
    expect(far.height / far.width).toBeLessThan(near.height / near.width);
  });
});
