/**
 * Leiden community detection (Traag, Waltman & van Eck 2019) on modularity, as scanpy's
 * `sc.tl.leiden(flavor="igraph")` runs it: weighted, undirected, with a resolution γ and a
 * fixed number of iterations, each starting from the last one's clusters. Ported from
 * dimensional-reduction-exploration v4.0 (`web/src/leiden.ts`).
 *
 * Each pass moves nodes between clusters while that raises modularity, refines every cluster
 * into well-connected pieces (so no cluster ends up disconnected, Leiden's fix over Louvain),
 * then collapses the refined pieces into single nodes and repeats on that smaller graph,
 * until nothing more can be merged. `tests/scanpy.test.ts` compares its modularity with igraph's.
 */
import { seededRng, shuffle } from "@workspace/datasets";
import type { Rng } from "@workspace/datasets";
import type { Graph } from "./knn.ts";

export interface LeidenOptions {
  resolution: number;
  /** Whole passes; 2 is scanpy's default. */
  iterations: number;
  seed: number;
  /** Randomness in the refinement step; igraph's default. */
  beta?: number;
  /** Clusters to start from (ids below n), e.g. the last run's; otherwise every node starts alone. */
  initial?: ArrayLike<number>;
}

/** A graph during aggregation: nodes may stand for many original nodes, so they carry their total strength. */
interface Level {
  graph: Graph;
  /** Each node's strength (weighted degree) in the original graph, summed over the nodes it stands for. */
  strength: Float64Array;
}

function strengths(g: Graph): Float64Array {
  const k = new Float64Array(g.n);
  for (let i = 0; i < g.n; i++) {
    for (let e = g.offsets[i]; e < g.offsets[i + 1]; e++) {
      k[i] += g.weights[e];
    }
  }
  return k;
}

const sum = (xs: Iterable<number>) => {
  let total = 0;
  for (const x of xs) {
    total += x;
  }
  return total;
};

/** Modularity Q = 1/2m Σ_ij (A_ij − γ k_i k_j / 2m) δ(c_i, c_j), as igraph's `Graph.modularity`. */
export function modularity(g: Graph, membership: ArrayLike<number>, resolution = 1): number {
  const k = strengths(g);
  const twoM = sum(k);
  if (twoM === 0) {
    return 0;
  }
  const total = new Map<number, number>();
  let inside = 0;
  for (let i = 0; i < g.n; i++) {
    total.set(membership[i], (total.get(membership[i]) ?? 0) + k[i]);
    for (let e = g.offsets[i]; e < g.offsets[i + 1]; e++) {
      if (membership[g.nbrs[e]] === membership[i]) {
        inside += g.weights[e];
      }
    }
  }
  let expected = 0;
  for (const K of total.values()) {
    expected += K * K;
  }
  return (inside - (resolution * expected) / twoM) / twoM;
}

/** Renumbers clusters 0..c−1, largest first (ties by first appearance). */
function renumber(membership: Int32Array): Int32Array {
  const sizes = new Map<number, number>();
  const first = new Map<number, number>();
  for (const [i, c] of membership.entries()) {
    sizes.set(c, (sizes.get(c) ?? 0) + 1);
    if (!first.has(c)) {
      first.set(c, i);
    }
  }
  const ids = [...sizes.keys()].toSorted(
    (a, b) => sizes.get(b)! - sizes.get(a)! || first.get(a)! - first.get(b)!,
  );
  const to = new Map(ids.map((c, i) => [c, i]));
  return membership.map((c) => to.get(c)!);
}

/** Each node's cluster, numbered from 0, largest first. */
export function leiden(
  g: Graph,
  { resolution, iterations, seed, beta = 0.01, initial }: LeidenOptions,
): Int32Array {
  const rand = seededRng(seed);
  const k = strengths(g);
  const twoM = sum(k);
  let membership: Int32Array = initial
    ? Int32Array.from(initial)
    : Int32Array.from({ length: g.n }, (_, i) => i);
  if (twoM === 0) {
    return membership;
  }
  // γ / 2m: the cost of putting two units of strength in one cluster.
  const gamma = resolution / twoM;

  for (let it = 0; it < iterations; it++) {
    let level: Level = { graph: g, strength: k };
    // Which level-node each original node is currently part of.
    let nodeOf: Int32Array = Int32Array.from({ length: g.n }, (_, i) => i);
    let partition: Int32Array = Int32Array.from(membership);
    for (;;) {
      partition = moveNodesFast(level, partition, gamma, rand);
      if (new Set(partition).size === level.graph.n) {
        break;
      }
      let refined = refine(level, partition, gamma, beta, rand);
      // If refinement merged nothing, collapse the clusters themselves (as igraph does), so each pass shrinks the graph.
      if (new Set(refined).size === level.graph.n) {
        refined = partition;
      }
      const { next, mapping } = aggregate(level, refined);
      // The collapsed graph starts from the unrefined clusters, so refinement never undoes a merge.
      const clusterIds = firstAppearance(partition);
      const nextPartition = new Int32Array(next.graph.n);
      for (let v = 0; v < level.graph.n; v++) {
        nextPartition[mapping[v]] = clusterIds[v];
      }
      nodeOf = nodeOf.map((v) => mapping[v]);
      level = next;
      partition = nextPartition;
    }
    const final = partition;
    membership = renumber(nodeOf.map((v) => final[v]));
  }
  return membership;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Each id renumbered 0, 1, … in the order it first appears. */
function firstAppearance(ids: Int32Array): Int32Array {
  const to = new Map<number, number>();
  return ids.map((id) => {
    if (!to.has(id)) {
      to.set(id, to.size);
    }
    return to.get(id)!;
  });
}

/** Per cluster id (below n), the summed strength of its nodes. */
function clusterTotals(partition: Int32Array, strength: Float64Array): Float64Array {
  const total = new Float64Array(partition.length);
  for (let v = 0; v < partition.length; v++) {
    total[partition[v]] += strength[v];
  }
  return total;
}

/**
 * Scratch for one node's edge weight to each neighbouring cluster (or piece): `linkTo` by cluster,
 * `touched` the clusters it holds weight for. Allocated once per call, cleared after each node.
 */
interface Links {
  linkTo: Float64Array;
  touched: Array<number>;
}

function addLink({ linkTo, touched }: Links, c: number, w: number): void {
  if (linkTo[c] === 0) {
    touched.push(c);
  }
  linkTo[c] += w;
}

function clearLinks({ linkTo, touched }: Links): void {
  for (const c of touched) {
    linkTo[c] = 0;
  }
  touched.length = 0;
}

/** The clusters during the fast move: each one's strength and size, and the ids free to open a new one, lowest last. */
interface Clusters {
  total: Float64Array;
  size: Int32Array;
  empty: Array<number>;
}

function tally(partition: Int32Array, strength: Float64Array): Clusters {
  const n = partition.length;
  const size = new Int32Array(n);
  for (const c of partition) {
    size[c]++;
  }
  const empty: Array<number> = [];
  for (let c = n - 1; c >= 0; c--) {
    if (size[c] === 0) {
      empty.push(c);
    }
  }
  return { total: clusterTotals(partition, strength), size, empty };
}

/** Moves each node, from a queue in random order, to the neighbouring cluster (or a new, empty one) that gains most. */
function moveNodesFast(
  { graph, strength }: Level,
  initial: Int32Array,
  gamma: number,
  rand: Rng,
): Int32Array {
  const n = graph.n;
  const partition = Int32Array.from(initial);
  const clusters = tally(partition, strength);
  const queue = shuffle(range(n), rand);
  const queued = new Uint8Array(n).fill(1);
  const links: Links = { linkTo: new Float64Array(n), touched: [] };
  for (let head = 0; head < queue.length; head++) {
    const v = queue[head];
    queued[v] = 0;
    const from = partition[v];
    for (let e = graph.offsets[v]; e < graph.offsets[v + 1]; e++) {
      if (graph.nbrs[e] !== v) {
        addLink(links, partition[graph.nbrs[e]], graph.weights[e]);
      }
    }
    clusters.total[from] -= strength[v];
    clusters.size[from]--;
    const best = bestCluster(links, clusters, from, gamma * strength[v]);
    clearLinks(links);
    clusters.total[best] += strength[v];
    clusters.size[best]++;
    if (best !== from) {
      if (clusters.size[from] === 0) {
        clusters.empty.push(from);
      }
      partition[v] = best;
      requeueNeighbours(graph, v, partition, queue, queued);
    }
  }
  return partition;
}

/**
 * Where a node taken out of `from` gains most, `cost` being γ/2m times its strength: staying put
 * competes on the same footing as moving, and when every option loses, it goes on its own to an
 * empty cluster (its old one, if it was alone there; otherwise one taken from `empty`).
 */
function bestCluster(
  { linkTo, touched }: Links,
  { total, size, empty }: Clusters,
  from: number,
  cost: number,
): number {
  let best = from;
  let bestGain = linkTo[from] - cost * total[from];
  for (const c of touched) {
    const gain = linkTo[c] - cost * total[c];
    if (gain > bestGain) {
      best = c;
      bestGain = gain;
    }
  }
  if (bestGain >= 0) {
    return best;
  }
  return size[from] === 0 ? from : empty.pop()!;
}

/** After v moved, queues each neighbour not already queued and not in v's new cluster. */
function requeueNeighbours(
  graph: Graph,
  v: number,
  partition: Int32Array,
  queue: Array<number>,
  queued: Uint8Array,
): void {
  for (let e = graph.offsets[v]; e < graph.offsets[v + 1]; e++) {
    const u = graph.nbrs[e];
    if (!queued[u] && partition[u] !== partition[v]) {
      queued[u] = 1;
      queue.push(u);
    }
  }
}

/** The refined pieces: each one's strength, size, and edge weight to the rest of its cluster. */
interface Pieces {
  total: Float64Array;
  size: Int32Array;
  external: Float64Array;
}

/** Every node a piece of its own. */
function singletons({ graph, strength }: Level, partition: Int32Array): Pieces {
  const external = new Float64Array(graph.n);
  for (let v = 0; v < graph.n; v++) {
    for (let e = graph.offsets[v]; e < graph.offsets[v + 1]; e++) {
      if (graph.nbrs[e] !== v && partition[graph.nbrs[e]] === partition[v]) {
        external[v] += graph.weights[e];
      }
    }
  }
  return { total: Float64Array.from(strength), size: new Int32Array(graph.n).fill(1), external };
}

/** Whether a piece of strength `s` links to the rest of its cluster (strength C) at least as much as chance would. */
function wellConnected(external: number, s: number, C: number, gamma: number): boolean {
  return external >= gamma * s * (C - s);
}

/**
 * Splits each cluster into well-connected pieces: starting from singletons, each still-alone
 * node that is well connected to the rest of its cluster may join a well-connected piece of
 * the same cluster, picked at random weighted towards the biggest gain.
 */
function refine(
  level: Level,
  partition: Int32Array,
  gamma: number,
  beta: number,
  rand: Rng,
): Int32Array {
  const { graph, strength } = level;
  const n = graph.n;
  const refined = Int32Array.from(range(n));
  const clusterTotal = clusterTotals(partition, strength);
  const pieces = singletons(level, partition);
  const links: Links = { linkTo: new Float64Array(n), touched: [] };
  for (const v of shuffle(range(n), rand)) {
    const own = refined[v];
    const C = clusterTotal[partition[v]];
    if (pieces.size[own] !== 1 || !wellConnected(pieces.external[own], strength[v], C, gamma)) {
      continue;
    }
    for (let e = graph.offsets[v]; e < graph.offsets[v + 1]; e++) {
      const u = graph.nbrs[e];
      if (u !== v && partition[u] === partition[v]) {
        addLink(links, refined[u], graph.weights[e]);
      }
    }
    const chosen = choosePiece(links, pieces, own, strength[v], C, gamma, beta, rand);
    if (chosen !== own) {
      // Joining r: its external weight gains v's, less the edges between them (now inside).
      pieces.external[chosen] += pieces.external[own] - 2 * links.linkTo[chosen];
      pieces.total[chosen] += strength[v];
      pieces.size[chosen]++;
      pieces.size[own] = 0;
      refined[v] = chosen;
    }
    clearLinks(links);
  }
  return refined;
}

/**
 * The piece a lone node of strength `s` joins, in a cluster of strength C: staying alone (gain 0),
 * or any other well-connected piece it links to that it gains by joining, picked at random with
 * odds exp(gain / β), so mostly the biggest gain.
 */
function choosePiece(
  { linkTo, touched }: Links,
  { total, external }: Pieces,
  own: number,
  s: number,
  C: number,
  gamma: number,
  beta: number,
  rand: Rng,
): number {
  const options: Array<number> = [own];
  const gains: Array<number> = [0];
  for (const r of touched) {
    const gain = linkTo[r] - gamma * s * total[r];
    if (r !== own && wellConnected(external[r], total[r], C, gamma) && gain >= 0) {
      options.push(r);
      gains.push(gain);
    }
  }
  const maxGain = Math.max(...gains);
  const odds = gains.map((g) => Math.exp((g - maxGain) / beta));
  let pick = rand() * sum(odds);
  for (const [o, odd] of odds.entries()) {
    pick -= odd;
    if (pick <= 0) {
      return options[o];
    }
  }
  return options.at(-1)!;
}

/** Collapses each refined piece into one node, summing edge weights between pieces and the strengths within each. */
function aggregate({ graph, strength }: Level, refined: Int32Array) {
  const mapping = firstAppearance(refined);
  // Ids by first appearance: the last new one is the largest.
  const m = mapping.reduce((top, id) => Math.max(top, id + 1), 0);
  const nextStrength = new Float64Array(m);
  const rows = Array.from({ length: m }, () => new Map<number, number>());
  for (let v = 0; v < graph.n; v++) {
    const a = mapping[v];
    nextStrength[a] += strength[v];
    for (let e = graph.offsets[v]; e < graph.offsets[v + 1]; e++) {
      const b = mapping[graph.nbrs[e]];
      rows[a].set(b, (rows[a].get(b) ?? 0) + graph.weights[e]);
    }
  }
  const offsets = new Int32Array(m + 1);
  for (const [i, row] of rows.entries()) {
    offsets[i + 1] = offsets[i] + row.size;
  }
  const nbrs = new Int32Array(offsets[m]);
  const weights = new Float64Array(offsets[m]);
  for (const [i, row] of rows.entries()) {
    let at = offsets[i];
    for (const [j, w] of row) {
      nbrs[at] = j;
      weights[at++] = w;
    }
  }
  const next: Level = { graph: { n: m, offsets, nbrs, weights }, strength: nextStrength };
  return { next, mapping };
}
