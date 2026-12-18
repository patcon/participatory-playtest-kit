import { describe, expect, it } from "vite-plus/test";
import { graphFromEdges, knnGraph, leiden, modularity } from "../src/index.ts";
import type { Graph } from "../src/index.ts";
import fixture from "./fixtures/scanpy.json" with { type: "json" };

/** Leiden seeds per case: both sides are randomised heuristics, so ours is judged by its mean. */
const SEEDS = [0, 1, 2, 3, 4];
/** scanpy's weights are float32: within this of ours, as far as float32 rounding of distances moves them. */
const WEIGHT_TOLERANCE = 1e-5;
/** How much lower our mean modularity may be than igraph's. */
const MODULARITY_SLACK = 0.005;

/** Each undirected edge once, as "i-j" with i < j, to its weight. */
function edges(g: Graph): Map<string, number> {
  const out = new Map<string, number>();
  for (let i = 0; i < g.n; i++) {
    for (let e = g.offsets[i]; e < g.offsets[i + 1]; e++) {
      if (i < g.nbrs[e]) {
        out.set(`${i}-${g.nbrs[e]}`, g.weights[e]);
      }
    }
  }
  return out;
}

describe.each(fixture.cases)("against scanpy: $name", (c) => {
  const n = c.membership.length;
  const theirs = graphFromEdges(n, c.edges.i, c.edges.j, c.edges.w);

  it("builds the same kNN graph as sc.pp.neighbors", () => {
    const ours = edges(knnGraph(Float32Array.from(c.points), n, c.dim, c.nNeighbors));
    const expected = edges(theirs);
    expect([...ours.keys()].toSorted()).toEqual([...expected.keys()].toSorted());
    for (const [key, w] of expected) {
      expect(Math.abs(ours.get(key)! - w), key).toBeLessThanOrEqual(WEIGHT_TOLERANCE);
    }
  });

  it("scores igraph's clusters as igraph does", () => {
    expect(modularity(theirs, c.membership, c.resolution)).toBeCloseTo(c.modularity, 6);
  });

  it("finds clusters at least as good as sc.tl.leiden(flavor='igraph'), by modularity", () => {
    const qs = SEEDS.map((seed) =>
      modularity(
        theirs,
        leiden(theirs, { resolution: c.resolution, iterations: c.nIterations, seed }),
        c.resolution,
      ),
    );
    const mean = qs.reduce((a, b) => a + b, 0) / qs.length;
    expect(mean).toBeGreaterThanOrEqual(c.modularity - MODULARITY_SLACK);
  });
});
