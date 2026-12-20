/**
 * The kNN graph scanpy's `sc.pp.neighbors` builds (method "umap"): exact k nearest neighbours (the
 * point itself counted as the first), then UMAP's fuzzy simplicial set as edge weights. Ported from
 * dimensional-reduction-exploration v4.0 (`web/src/knn.ts`); `tests/scanpy.test.ts` checks it against
 * scanpy's own on the fixture `scripts/reference.py` writes.
 */

/** An undirected weighted graph in compressed sparse rows: node i's neighbours are nbrs[offsets[i]..offsets[i+1]]. */
export interface Graph {
  n: number;
  offsets: Int32Array;
  nbrs: Int32Array;
  weights: Float64Array;
}

const SMOOTH_K_TOLERANCE = 1e-5;
const MIN_K_DIST_SCALE = 1e-3;
const N_ITER = 64;

/** Each row's k nearest rows (itself first) and their euclidean distances. `points` is n × dim, row after row. */
export function nearestNeighbours(points: ArrayLike<number>, n: number, dim: number, k: number) {
  const indices = new Int32Array(n * k);
  const dists = new Float64Array(n * k);
  const d2 = squaredDistances(points, n, dim);
  const best = new Float64Array(k);
  for (let i = 0; i < n; i++) {
    nearestOf(i, d2.subarray(i * n, (i + 1) * n), indices.subarray(i * k, (i + 1) * k), best);
    for (let m = 0; m < k; m++) {
      dists[i * k + m] = Math.sqrt(Math.max(0, best[m]));
    }
  }
  return { indices, dists };
}

/** Squared distances between every pair of rows, n × n, each pair computed once; n is at most a few hundred. */
function squaredDistances(points: ArrayLike<number>, n: number, dim: number): Float64Array {
  const d2 = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let s = 0;
      for (let c = 0; c < dim; c++) {
        const diff = points[i * dim + c] - points[j * dim + c];
        s += diff * diff;
      }
      d2[i * n + j] = s;
      d2[j * n + i] = s;
    }
  }
  return d2;
}

/**
 * Row i's k nearest into `row` (itself first) and their squared distances into `best`, from `d2i`, its
 * squared distance to every row: a running top k kept sorted by insertion. Shifting only past strictly
 * farther entries keeps ties in index order, as a stable sort would.
 */
function nearestOf(i: number, d2i: Float64Array, row: Int32Array, best: Float64Array): void {
  const k = row.length;
  best.fill(Infinity);
  best[0] = -1;
  row[0] = i;
  for (let j = 0; j < d2i.length; j++) {
    const s = d2i[j];
    if (j === i || s >= best[k - 1]) {
      continue;
    }
    let m = k - 1;
    while (m > 1 && best[m - 1] > s) {
      best[m] = best[m - 1];
      row[m] = row[m - 1];
      m--;
    }
    best[m] = s;
    row[m] = j;
  }
}

function mean(values: Float64Array): number {
  let total = 0;
  for (const v of values) {
    total += v;
  }
  return total / values.length;
}

/** UMAP's smooth_knn_dist: per row, the distance to its nearest neighbour (rho) and a bandwidth (sigma). */
function smoothKnnDist(dists: Float64Array, n: number, k: number) {
  const target = Math.log2(k);
  const rhos = new Float64Array(n);
  const sigmas = new Float64Array(n);
  const meanAll = mean(dists);
  for (let i = 0; i < n; i++) {
    const row = dists.subarray(i * k, (i + 1) * k);
    rhos[i] = row.find((d) => d > 0) ?? 0;
    const floor = MIN_K_DIST_SCALE * (rhos[i] > 0 ? mean(row) : meanAll);
    sigmas[i] = Math.max(bandwidth(row, rhos[i], target), floor);
  }
  return { rhos, sigmas };
}

/** The sigma at which a row's memberships sum to `target` (log2 k), by binary search, doubling while unbounded. */
function bandwidth(row: Float64Array, rho: number, target: number): number {
  let lo = 0;
  let hi = Infinity;
  let mid = 1;
  for (let it = 0; it < N_ITER; it++) {
    const psum = membershipSum(row, rho, mid);
    if (Math.abs(psum - target) < SMOOTH_K_TOLERANCE) {
      break;
    }
    if (psum > target) {
      hi = mid;
      mid = (lo + hi) / 2;
    } else {
      lo = mid;
      mid = hi === Infinity ? mid * 2 : (lo + hi) / 2;
    }
  }
  return mid;
}

/** A row's membership strengths summed at bandwidth `sigma`, its first entry (the point itself) left out. */
function membershipSum(row: Float64Array, rho: number, sigma: number): number {
  let psum = 0;
  for (let j = 1; j < row.length; j++) {
    const d = row[j] - rho;
    psum += d > 0 ? Math.exp(-(d / sigma)) : 1;
  }
  return psum;
}

/** A graph from symmetric edge weights held as a map per row. */
function fromRows(rows: ReadonlyArray<ReadonlyMap<number, number>>): Graph {
  const n = rows.length;
  const offsets = new Int32Array(n + 1);
  for (const [i, row] of rows.entries()) {
    offsets[i + 1] = offsets[i] + row.size;
  }
  const nbrs = new Int32Array(offsets[n]);
  const weights = new Float64Array(offsets[n]);
  for (const [i, row] of rows.entries()) {
    let at = offsets[i];
    for (const [j, w] of [...row].toSorted((a, b) => a[0] - b[0])) {
      nbrs[at] = j;
      weights[at++] = w;
    }
  }
  return { n, offsets, nbrs, weights };
}

/** UMAP's directed membership strengths: directed[i] maps each of i's k nearest (not itself) to w(j|i). */
function memberships(points: ArrayLike<number>, n: number, dim: number, k: number) {
  const { indices, dists } = nearestNeighbours(points, n, dim, k);
  const { rhos, sigmas } = smoothKnnDist(dists, n, k);
  const directed: Array<Map<number, number>> = Array.from(
    { length: n },
    () => new Map<number, number>(),
  );
  for (let i = 0; i < n; i++) {
    for (let m = 0; m < k; m++) {
      const j = indices[i * k + m];
      if (j === i) {
        continue;
      }
      const d = dists[i * k + m] - rhos[i];
      directed[i].set(j, d <= 0 || sigmas[i] === 0 ? 1 : Math.exp(-d / sigmas[i]));
    }
  }
  return directed;
}

/** scanpy's connectivities for `points` (n × dim): k includes the point itself, as in sc.pp.neighbors. */
export function knnGraph(points: ArrayLike<number>, n: number, dim: number, k: number): Graph {
  const kk = Math.max(2, Math.min(k, n));
  // Directed membership strengths, then the fuzzy union P + Pᵀ − P∘Pᵀ.
  const directed = memberships(points, n, dim, kk);
  const rows: Array<Map<number, number>> = Array.from(
    { length: n },
    () => new Map<number, number>(),
  );
  for (let i = 0; i < n; i++) {
    for (const [j, w] of directed[i]) {
      const back = directed[j].get(i) ?? 0;
      const sym = w + back - w * back;
      if (sym > 0) {
        rows[i].set(j, sym);
        rows[j].set(i, sym);
      }
    }
  }
  return fromRows(rows);
}

/**
 * How much each point counts each other as a neighbour, dense n × n: `[i * n + j]` is w(j|i), UMAP's membership
 * strength of j in i's neighbourhood, 0 past i's k nearest. One-way, it isn't symmetric: an outlier counts the
 * dense points near it, which needn't count it back. Otherwise it's the fuzzy union, the weights `knnGraph` gives.
 */
export function neighbourAffinity(
  points: ArrayLike<number>,
  n: number,
  dim: number,
  k: number,
  oneWay: boolean,
): Float32Array {
  const affinity = new Float32Array(n * n);
  if (n < 2) {
    return affinity;
  }
  const directed = memberships(points, n, dim, Math.max(2, Math.min(k, n)));
  for (let i = 0; i < n; i++) {
    for (const [j, w] of directed[i]) {
      if (oneWay) {
        affinity[i * n + j] = w;
      } else {
        const back = directed[j].get(i) ?? 0;
        affinity[i * n + j] = w + back - w * back;
        affinity[j * n + i] = affinity[i * n + j];
      }
    }
  }
  return affinity;
}

/** A graph from an undirected edge list, each edge once, e.g. scanpy's connectivities. */
export function graphFromEdges(
  n: number,
  i: ReadonlyArray<number>,
  j: ReadonlyArray<number>,
  w: ReadonlyArray<number>,
): Graph {
  const rows: Array<Map<number, number>> = Array.from(
    { length: n },
    () => new Map<number, number>(),
  );
  for (const [e, a] of i.entries()) {
    rows[a].set(j[e], w[e]);
    rows[j[e]].set(a, w[e]);
  }
  return fromRows(rows);
}
