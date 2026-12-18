# @workspace/clustering

Clustering over one vector per person, as scanpy does it: it plays scanpy to [`@workspace/datasets`](../datasets/README.md)' AnnData. Ported from [dimensional-reduction-exploration](https://github.com/patcon/dimensional-reduction-exploration) v4.0 (`v4-0/web/src/knn.ts` and `leiden.ts`), checked against scanpy itself. Pure TypeScript: no React, and no room or shell imports. Its one dependency is datasets' seeded RNG.

```sh
vp run @workspace/clustering#test
vp run @workspace/clustering#typecheck
uv run packages/clustering/scripts/reference.py   # rewrite tests/fixtures/scanpy.json
```

| Import                  | File                 | What                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/clustering` | `src/knn.ts`         | `knnGraph(points, n, dim, k)`, scanpy's `sc.pp.neighbors` connectivities (exact k nearest, the point itself first, then UMAP's fuzzy union) as a CSR `Graph`; `nearestNeighbours`, `neighbourAffinity` (dense, one-way or symmetric) and `graphFromEdges`. |
| `@workspace/clustering` | `src/leiden.ts`      | `leiden(graph, { resolution, iterations, seed, beta?, initial? })`, as `sc.tl.leiden(flavor="igraph")` runs it, clusters numbered largest first; `modularity(graph, membership, resolution)`, as igraph scores it.                                         |
| `@workspace/clustering` | `src/stableCodes.ts` | `stableCodes(previous, next)`, `next`'s clusters renumbered to the previous run's codes by most shared members (greedy), so a group keeps its colour; a new cluster takes a code neither run uses.                                                         |
| `@workspace/clustering` | `src/agreement.ts`   | `adjustedRandIndex(a, b)`, how far two clusterings agree beyond chance: 1 for the same grouping, about 0 for unrelated ones, as scikit-learn's `adjusted_rand_score`.                                                                                      |

- `points` is n × dim, row after row, in any `ArrayLike<number>`; pass a `Float32Array` to match scanpy, which works in float32. The pairwise distances are computed whole, so n is meant to stay in the hundreds.
- `scripts/reference.py` (PEP 723, run with `uv run`) builds seeded gaussian blobs, three cases of different sizes, k and resolution, and writes scanpy's kNN edges, its Leiden clusters and their modularity to `tests/fixtures/scanpy.json`, with the versions it ran. Nothing is downloaded.
- `tests/scanpy.test.ts` — on each case, `knnGraph` gives scanpy's edges exactly, with weights within 1e-5 (3.2e-6 at most when written), `modularity` scores igraph's clusters as igraph did, and `leiden` on scanpy's graph reaches igraph's modularity, less 0.005 at most, averaged over five seeds (it matches on two cases and is 0.0017 below on the three close blobs).
- `tests/stableCodes.test.ts` and `tests/agreement.test.ts` — codes kept through moves, splits and departures; the adjusted Rand index against scikit-learn's own examples.
