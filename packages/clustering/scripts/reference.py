# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["scanpy>=1.10", "igraph>=0.11", "numpy"]
#
# [tool.uv]
# # Intel macOS: newer llvmlite and numba ship no x86_64 macOS wheels (a source build needs LLVM).
# constraint-dependencies = ["llvmlite<0.45", "numba<0.62"]
# ///
"""Write tests/fixtures/scanpy.json: scanpy's kNN graph and Leiden clusters on seeded gaussian blobs.

`tests/scanpy.test.ts` builds knnGraph() on the same points and runs leiden() on scanpy's graph,
and checks them against what this writes. Nothing is downloaded: every case's points come from
numpy's seeded generator, so a rerun writes the same fixture (up to scanpy's own changes).

    uv run packages/clustering/scripts/reference.py
"""

import json
from importlib.metadata import version
from pathlib import Path

import igraph as ig
import numpy as np
import scanpy as sc
from anndata import AnnData

OUT = Path(__file__).parent.parent / "tests" / "fixtures" / "scanpy.json"
SEED = 0
N_ITERATIONS = 2

# (name, blob sizes, dimensions, how far apart the blob centres are spread, n_neighbors, resolution)
CASES = [
    ("five blobs", [50, 40, 30, 20, 10], 10, 3.0, 15, 1.0),
    ("three close blobs", [25, 20, 15], 6, 1.5, 8, 0.5),
    ("four small blobs", [12, 10, 10, 8], 4, 2.5, 5, 2.0),
]


def blobs(sizes: list[int], dim: int, spread: float, rng: np.random.Generator) -> np.ndarray:
    """Unit-variance gaussian blobs around centres drawn with standard deviation `spread`, shuffled, as float32."""
    centres = rng.normal(0, spread, size=(len(sizes), dim))
    points = np.concatenate([rng.normal(centre, 1.0, size=(size, dim)) for centre, size in zip(centres, sizes)])
    return points[rng.permutation(len(points))].astype(np.float32)


def case(name: str, sizes: list[int], dim: int, spread: float, k: int, resolution: float, rng: np.random.Generator) -> dict:
    points = blobs(sizes, dim, spread, rng)
    n = len(points)
    adata = AnnData(X=points)
    sc.pp.neighbors(adata, n_neighbors=k, use_rep="X", random_state=SEED)
    sc.tl.leiden(
        adata,
        resolution=resolution,
        flavor="igraph",
        n_iterations=N_ITERATIONS,
        directed=False,
        random_state=SEED,
    )
    membership = adata.obs["leiden"].astype(int).to_numpy()
    conn = adata.obsp["connectivities"].tocoo()
    upper = conn.row < conn.col
    i, j, w = conn.row[upper], conn.col[upper], conn.data[upper]
    graph = ig.Graph(n=n, edges=list(zip(i.tolist(), j.tolist())), directed=False)
    modularity = graph.modularity(membership.tolist(), weights=w.tolist(), resolution=resolution)
    print(f"{name}: n={n}, {len(i)} edges, {len(set(membership))} clusters, modularity {modularity:.4f}")
    return {
        "name": name,
        "dim": dim,
        "nNeighbors": k,
        "resolution": resolution,
        "nIterations": N_ITERATIONS,
        # Row after row; each float32 written as the float64 it is exactly, so the test's Float32Array gets the same bits.
        "points": [float(x) for x in points.ravel()],
        # Each undirected edge once (i < j), with scanpy's float32 weight.
        "edges": {"i": i.tolist(), "j": j.tolist(), "w": [float(x) for x in w]},
        "membership": membership.tolist(),
        "modularity": modularity,
    }


def main() -> None:
    rng = np.random.default_rng(SEED)
    cases = [case(*spec, rng) for spec in CASES]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    versions = {name: version(name) for name in ("scanpy", "igraph", "numpy")}
    OUT.write_text(json.dumps({"versions": versions, "cases": cases}) + "\n")
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    main()
