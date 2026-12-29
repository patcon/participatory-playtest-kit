import { seededRng } from "@workspace/datasets";
import { describe, expect, it } from "vite-plus/test";
import { homeOf, nodeRadius, forceLayout } from "../src/lib/force-layout.ts";
import type { LayoutNode, Link, Place } from "../src/lib/force-layout.ts";
import type { Bounds } from "@workspace/ui/lib/edges";

const STAGE = { width: 1200, height: 800 };

const at = (nodes: ReadonlyArray<LayoutNode>, id: string) => {
  const node = nodes.find((n) => n.id === id)!;
  return { x: node.x ?? Number.NaN, y: node.y ?? Number.NaN };
};
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const homeIn = (id: string) => {
  const { homeX, homeY } = homeOf(id);
  return { x: homeX * STAGE.width, y: homeY * STAGE.height };
};

/** Two ids whose homes are far apart, so pulling them together shows. */
function farApart(): [string, string] {
  const ids = Array.from({ length: 40 }, (_, i) => `p${i}`);
  let best: [string, string] = ["p0", "p1"];
  for (const a of ids) {
    for (const b of ids) {
      if (distance(homeIn(a), homeIn(b)) > distance(homeIn(best[0]), homeIn(best[1]))) {
        best = [a, b];
      }
    }
  }
  return best;
}

/** How far a point is from each edge of `stage`, nearest first. */
const edgeDistances = ({ x, y }: { x: number; y: number }, stage: Bounds) =>
  [
    { edge: "left", distance: x },
    { edge: "right", distance: stage.width - x },
    { edge: "top", distance: y },
    { edge: "bottom", distance: stage.height - y },
  ].sort((a, b) => a.distance - b.distance);
const settled = (ids: ReadonlyArray<string>, stage: Bounds = STAGE) => {
  const layout = forceLayout(stage);
  layout.update(
    ids.map((id) => ({ id })),
    [],
    "place",
    seededRng(8),
  );
  layout.tick(300);
  return layout;
};
const room = ["a", "b", "c", "d", "e"];
const without = (id: string) => room.flatMap((other) => (other === id ? [] : [{ id: other }]));

/** How far a node went toward the edge nearest where it started leaving, and along it. */
const departure = (layout: ReturnType<typeof forceLayout>, id: string, stage: Bounds) => {
  const start = at(layout.simulation.nodes(), id);
  const [nearest] = edgeDistances(start, stage);
  let last = start;
  while (layout.simulation.nodes().some((node) => node.id === id)) {
    last = at(layout.simulation.nodes(), id);
    layout.tick();
  }
  const across = nearest.edge === "left" || nearest.edge === "right";
  return {
    toward: Math.abs(across ? last.x - start.x : last.y - start.y),
    sideways: Math.abs(across ? last.y - start.y : last.x - start.x),
  };
};

/** Checks each node is near a corner of the stage, clockwise from its top left. */
const expectCorners = (
  layout: ReturnType<typeof forceLayout>,
  stage: Bounds,
  corners: ReadonlyArray<string>,
) => {
  const [low, high] = [0.08, 0.92];
  const spots = [
    [low, low],
    [high, low],
    [high, high],
    [low, high],
  ];
  for (const [i, id] of corners.entries()) {
    const node = at(layout.simulation.nodes(), id);
    expect(Math.abs(node.x / stage.width - spots[i][0]), id).toBeLessThan(0.04);
    expect(Math.abs(node.y / stage.height - spots[i][1]), id).toBeLessThan(0.04);
  }
};

describe("forceLayout", () => {
  it("brings a new node in from just outside the stage", () => {
    const layout = forceLayout(STAGE);
    layout.update([{ id: "a" }, { id: "b" }, { id: "c" }], [], "fly", seededRng(1));
    for (const node of layout.simulation.nodes()) {
      const inside =
        node.x! >= 0 && node.x! <= STAGE.width && node.y! >= 0 && node.y! <= STAGE.height;
      expect(inside).toBe(false);
    }
  });

  it("places a node at its home when it doesn't fly in, and keeps a home per id", () => {
    const layout = forceLayout(STAGE);
    layout.update([{ id: "a" }], [], "place", seededRng(1));
    const node = at(layout.simulation.nodes(), "a");
    expect(distance(node, homeIn("a"))).toBeLessThan(1);
    expect(homeOf("a")).toEqual(homeOf("a"));
    expect(homeOf("a")).not.toEqual(homeOf("b"));
  });

  it("settles an unlinked node near its home, wherever it came in", () => {
    const layout = forceLayout(STAGE);
    const ids = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
    layout.update(ids, [], "fly", seededRng(2));
    layout.tick(300);
    for (const { id } of ids) {
      const node = at(layout.simulation.nodes(), id);
      expect(distance(node, homeIn(id))).toBeLessThan(30);
    }
  });

  it("draws two linked nodes closer together than their homes are", () => {
    const [a, b] = farApart();
    const layout = forceLayout(STAGE);
    layout.update([{ id: a }, { id: b }], [], "place", seededRng(3));
    layout.tick(300);
    layout.update([{ id: a }, { id: b }], [[a, b]], "place", seededRng(3));
    layout.tick(300);
    const nodes = layout.simulation.nodes();
    const apart = distance(at(nodes, a), at(nodes, b));
    expect(apart).toBeLessThan(distance(homeIn(a), homeIn(b)) / 3);
  });

  it("keeps a node where it is when the room changes", () => {
    const layout = forceLayout(STAGE);
    layout.update([{ id: "a" }], [], "place", seededRng(4));
    layout.tick(50);
    const before = at(layout.simulation.nodes(), "a");
    layout.update([{ id: "a" }, { id: "b" }], [], "fly", seededRng(4));
    const after = at(layout.simulation.nodes(), "a");
    expect(after).toEqual(before);
  });

  const NARROW = { width: 360, height: 640 };
  const WIDE = { width: 1440, height: 900 };
  for (const [name, stages] of [
    ["a 360×640 stage", [NARROW]],
    ["a 1440×900 stage", [WIDE]],
    ["a 1440×900 stage that shrinks to 360×640 as links arrive", [WIDE, NARROW]],
  ] as const) {
    it(`keeps every arrived node whole on ${name} as the room forms`, () => {
      const ids = Array.from({ length: 30 }, (_, i) => `p${i}`);
      const grid: Array<Link> = ids.flatMap((id, i) => [
        ...(i % 6 < 5 ? [[id, ids[i + 1]] as const] : []),
        ...(i + 6 < 30 ? [[id, ids[i + 6]] as const] : []),
      ]);
      const everyone = ids.map((id) => ({ id }));
      let stage: Bounds = stages[0];
      const layout = forceLayout(stage);
      const run = (ticks: number) => {
        const r = nodeRadius(stage);
        for (let i = 0; i < ticks; i++) {
          layout.tick();
          for (const node of layout.simulation.nodes().filter((n) => n.arrived)) {
            expect(node.x! - r).toBeGreaterThanOrEqual(0);
            expect(node.y! - r).toBeGreaterThanOrEqual(0);
            expect(node.x! + r).toBeLessThanOrEqual(stage.width);
            expect(node.y! + r).toBeLessThanOrEqual(stage.height);
          }
        }
      };
      const random = seededRng(7);
      layout.update(everyone.slice(0, 26), [], "place", random);
      run(60);
      layout.update(everyone, [], "fly", random);
      run(60);
      for (let made = 4; made < grid.length + 4; made += 4) {
        layout.update(everyone, grid.slice(0, made), "place", random);
        if (made === 24) {
          stage = stages.at(-1)!;
          layout.resize(stage);
        }
        run(15);
      }
      run(300);
      expect(layout.simulation.nodes().every((n) => n.arrived)).toBe(true);
    });
  }

  it("sends a node that leaves off by its nearest edge, and forgets it once it's past", () => {
    const layout = settled(room);
    const start = at(layout.simulation.nodes(), "c");
    const [nearest] = edgeDistances(start, STAGE);
    layout.update(without("c"), [], "fly", seededRng(9));
    layout.tick(10);
    const leaving = layout.simulation.nodes().find((node) => node.id === "c");
    expect(leaving?.leaving).toBe(true);
    const after = edgeDistances(at(layout.simulation.nodes(), "c"), STAGE);
    expect(after[0]).toEqual({ edge: nearest.edge, distance: expect.any(Number) });
    expect(after[0].distance).toBeLessThan(nearest.distance - 10);
    layout.tick(80);
    expect(layout.simulation.nodes().map((node) => node.id)).not.toContain("c");
  });

  it("flies each node that leaves straight off, whoever it was near", () => {
    const stage = { width: 1600, height: 1300 };
    const ids = Array.from({ length: 12 }, (_, i) => `p${i}`);
    for (const id of ids) {
      const layout = settled(ids, stage);
      layout.update(
        ids.flatMap((other) => (other === id ? [] : [{ id: other }])),
        [],
        "fly",
        seededRng(9),
      );
      const { toward, sideways } = departure(layout, id, stage);
      expect(sideways, id).toBeLessThan(toward / 10);
    }
  });

  it("turns a node that leaves as it flies in straight off, losing its way in", () => {
    const stage = { width: 1600, height: 1300 };
    const ids = Array.from({ length: 12 }, (_, i) => `p${i}`);
    for (let seed = 1; seed <= 12; seed++) {
      const layout = settled(ids, stage);
      layout.update(
        [...ids, "late"].map((id) => ({ id })),
        [],
        "fly",
        seededRng(seed),
      );
      layout.tick(25);
      layout.update(
        ids.map((id) => ({ id })),
        [],
        "fly",
        seededRng(seed),
      );
      const { toward, sideways } = departure(layout, "late", stage);
      expect(sideways, `seed ${seed}: ${toward} toward`).toBeLessThan(30);
    }
  });

  it("leaves the others to settle at their homes", () => {
    const layout = settled(room);
    layout.update(without("c"), [], "fly", seededRng(9));
    layout.tick(300);
    for (const { id } of without("c")) {
      const node = layout.simulation.nodes().find((n) => n.id === id);
      expect(node?.leaving).toBe(false);
      expect(distance(at(layout.simulation.nodes(), id), homeIn(id))).toBeLessThan(30);
    }
  });

  it("turns a node round that comes back while it's leaving, and settles it at its home", () => {
    const layout = settled(room);
    layout.update(without("c"), [], "fly", seededRng(9));
    layout.tick(10);
    layout.update(
      room.map((id) => ({ id })),
      [],
      "fly",
      seededRng(9),
    );
    layout.tick(300);
    const node = layout.simulation.nodes().find((n) => n.id === "c");
    expect(node?.leaving).toBe(false);
    expect(distance(at(layout.simulation.nodes(), "c"), homeIn("c"))).toBeLessThan(30);
  });

  it("drops a node at once when it doesn't fly out", () => {
    const layout = settled(room);
    layout.update(without("c"), [], "place", seededRng(9));
    expect(layout.simulation.nodes().map((node) => node.id)).not.toContain("c");
  });

  it("gets everyone off a 4K stage before the simulation cools, all leaving at once", () => {
    const stage = { width: 3840, height: 2160 };
    const ids = Array.from({ length: 50 }, (_, i) => `p${i}`);
    const layout = settled(ids, stage);
    layout.update([], [], "fly", seededRng(10));
    while (layout.simulation.alpha() >= layout.simulation.alphaMin()) {
      layout.tick();
    }
    expect(layout.simulation.nodes()).toEqual([]);
  });

  it("lets a node fly in from off the stage, and keeps it on once it has arrived", () => {
    const layout = forceLayout(STAGE);
    layout.update([{ id: "a" }], [], "fly", seededRng(5));
    const [node] = layout.simulation.nodes();
    const inside = () =>
      node.x! >= 0 && node.x! <= STAGE.width && node.y! >= 0 && node.y! <= STAGE.height;
    expect(inside()).toBe(false);
    let arrivedAt: number | undefined;
    for (let tick = 0; tick < 200; tick++) {
      layout.tick();
      arrivedAt ??= inside() ? tick : undefined;
      if (arrivedAt !== undefined) {
        expect(inside()).toBe(true);
      }
    }
    expect(arrivedAt).toBeDefined();
  });

  describe("with places", () => {
    const [ROWS, COLS] = [5, 6];
    const seats = Array.from({ length: ROWS * COLS }, (_, i) => ({
      id: `p${i}`,
      row: Math.floor(i / COLS),
      col: i % COLS,
    }));
    const links: Array<Link> = seats.flatMap(({ id, row, col }, i) => [
      ...(col < COLS - 1 ? [[id, `p${i + 1}`] as const] : []),
      ...(row < ROWS - 1 ? [[id, `p${i + COLS}`] as const] : []),
    ]);
    const places = new Map<string, Place>(
      seats.map(({ id, row, col }) => [id, { x: col / (COLS - 1), y: row / (ROWS - 1) }]),
    );
    const mirrored = new Map([...places].map(([id, { x, y }]) => [id, { x: 1 - x, y }]));
    const [topLeft, topRight, bottomRight, bottomLeft] = ["p0", "p5", "p29", "p24"];

    const spread = (stage: Bounds) => {
      const layout = forceLayout(stage);
      layout.update(seats, links, "place", seededRng(11));
      layout.tick(300);
      layout.update(seats, links, "place", seededRng(11), places);
      return layout;
    };
    for (const stage of [STAGE, NARROW]) {
      it(`holds the corners near the corners of a ${stage.width}×${stage.height} stage`, () => {
        const layout = spread(stage);
        layout.settle();
        expectCorners(layout, stage, [topLeft, topRight, bottomRight, bottomLeft]);
      });
    }

    it("glides everyone across when the places are mirrored, within a second", () => {
      const layout = spread(STAGE);
      layout.settle();
      const start = at(layout.simulation.nodes(), topLeft);
      layout.update(seats, links, "fly", seededRng(11), mirrored);
      expect(at(layout.simulation.nodes(), topLeft)).toEqual(start);
      layout.tick(5);
      const partway = at(layout.simulation.nodes(), topLeft).x / STAGE.width;
      expect(partway).toBeGreaterThan(0.1);
      expect(partway).toBeLessThan(0.8);
      layout.tick(55);
      expectCorners(layout, STAGE, [topRight, topLeft, bottomLeft, bottomRight]);
    });

    it("keeps places as shares of the stage when it's resized", () => {
      const layout = spread(STAGE);
      layout.settle();
      layout.resize(NARROW);
      layout.simulation.alpha(0.3);
      layout.settle();
      expectCorners(layout, NARROW, [topLeft, topRight, bottomRight, bottomLeft]);
    });

    it("lets everyone go back to how they'd be without places once they're taken away", () => {
      const layout = spread(STAGE);
      layout.settle();
      layout.update(seats, links, "fly", seededRng(11));
      layout.simulation.alpha(1);
      layout.settle();
      const nodes = layout.simulation.nodes();
      expect(distance(at(nodes, topLeft), at(nodes, bottomRight))).toBeLessThan(
        distance({ x: 0, y: 0 }, { x: STAGE.width, y: STAGE.height }) / 2,
      );
    });

    it("eases a node to its place's size, and back once it has no place", () => {
      const layout = forceLayout(STAGE);
      const held = new Map([["a", { x: 0, y: 0, scale: 0.5 }]]);
      const scale = () => layout.simulation.nodes()[0].scale;
      layout.update([{ id: "a" }], [], "place", seededRng(13));
      layout.update([{ id: "a" }], [], "place", seededRng(13), held);
      layout.tick();
      expect(scale()).toBeLessThan(1);
      expect(scale()).toBeGreaterThan(0.5);
      layout.settle();
      expect(scale()).toBeCloseTo(0.5);
      layout.update([{ id: "a" }], [], "place", seededRng(13));
      layout.settle();
      expect(scale()).toBeCloseTo(1);
    });

    it("leaves a node with no place at its home", () => {
      const layout = forceLayout(STAGE);
      const held = new Map([["a", { x: 0, y: 0 }]]);
      layout.update([{ id: "a" }, { id: "b" }], [], "place", seededRng(12), held);
      layout.settle();
      expect(distance(at(layout.simulation.nodes(), "b"), homeIn("b"))).toBeLessThan(30);
    });
  });
});
