import { seededRandom } from "simulator";
import { describe, expect, it } from "vite-plus/test";
import { homeOf, seatLayout } from "../src/front/layout.ts";
import type { LayoutNode } from "../src/front/layout.ts";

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

describe("seatLayout", () => {
  it("brings a new node in from just outside the stage", () => {
    const layout = seatLayout(STAGE);
    layout.update([{ id: "a" }, { id: "b" }, { id: "c" }], [], "fly", seededRandom(1));
    for (const node of layout.simulation.nodes()) {
      const inside =
        node.x! >= 0 && node.x! <= STAGE.width && node.y! >= 0 && node.y! <= STAGE.height;
      expect(inside).toBe(false);
    }
  });

  it("places a node at its home when it doesn't fly in, and keeps a home per id", () => {
    const layout = seatLayout(STAGE);
    layout.update([{ id: "a" }], [], "place", seededRandom(1));
    const node = at(layout.simulation.nodes(), "a");
    expect(distance(node, homeIn("a"))).toBeLessThan(1);
    expect(homeOf("a")).toEqual(homeOf("a"));
    expect(homeOf("a")).not.toEqual(homeOf("b"));
  });

  it("settles an unlinked node near its home, wherever it came in", () => {
    const layout = seatLayout(STAGE);
    const ids = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
    layout.update(ids, [], "fly", seededRandom(2));
    layout.simulation.tick(300);
    for (const { id } of ids) {
      const node = at(layout.simulation.nodes(), id);
      expect(distance(node, homeIn(id))).toBeLessThan(30);
    }
  });

  it("draws two linked nodes closer together than their homes are", () => {
    const [a, b] = farApart();
    const layout = seatLayout(STAGE);
    layout.update([{ id: a }, { id: b }], [], "place", seededRandom(3));
    layout.simulation.tick(300);
    layout.update([{ id: a }, { id: b }], [[a, b]], "place", seededRandom(3));
    layout.simulation.tick(300);
    const nodes = layout.simulation.nodes();
    const apart = distance(at(nodes, a), at(nodes, b));
    expect(apart).toBeLessThan(distance(homeIn(a), homeIn(b)) / 3);
  });

  it("keeps a node where it is when the room changes", () => {
    const layout = seatLayout(STAGE);
    layout.update([{ id: "a" }], [], "place", seededRandom(4));
    layout.simulation.tick(50);
    const before = at(layout.simulation.nodes(), "a");
    layout.update([{ id: "a" }, { id: "b" }], [], "fly", seededRandom(4));
    const after = at(layout.simulation.nodes(), "a");
    expect(after).toEqual(before);
  });
});
