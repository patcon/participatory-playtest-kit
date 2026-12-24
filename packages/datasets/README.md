# @workspace/datasets

Per-person data that one activity produces and another takes as an input. For now the data comes from made-up samples or an imported JSON file, and matchmaking reads it to group people by how alike they are. Pure TypeScript: no React, and no room or shell imports.

```sh
vp run @workspace/datasets#test
vp run @workspace/datasets#typecheck
```

- `src/dataset.ts` — a `Dataset` lines up any number of columns with a list of participant ids, as AnnData does. A column is a `label` (levels and a code per person, -1 for missing), a `number`, or a `vector` (`geo` for [latitude, longitude]). Named `graphs`, as AnnData's `obsp`, hold weighted edges between rows (`i`, `j` and `weight`, row indices into `ids`), each pair at most once; a graph without direction, such as a kNN graph's connectivities, lists each pair both ways. `DatasetSchema` checks one from outside, and `parseDataset` says where one goes wrong. `rowsFor` picks rows by id, keeping a graph's edges between the rows it kept.
- `src/source.ts` — a `DatasetSource` is a sample with a seed, or a table. `datasetOf` gives its rows for any ids.
- `src/inputs.ts` — a `DataInput` is a source loaded into a room by an id of its own, and `DataInputsSchema` checks a room's list of them from outside. A feature keeps `inputs: Array<DataInput>` in its state and shows them with `@workspace/ui`'s `DataPane`, as matchmaking does.
- `src/samples/` — the samples, one file each, in the `SAMPLES` registry. A person's row comes from a seeded RNG of their id and the sample's seed, so a phone or a sim gets the same values in any crowd.
- `src/statements.ts` — a `StatementSet` is a name and statements to ask a room about, in order. It isn't a `Dataset`, whose rows are people. `PROTESTS` is what a new valence-statements demo starts with.
- `src/vectors.ts` — a `ColumnRef` names one column of one input (`ColumnRefSchema` checks one from outside); `vectorsFor` turns picked columns into one vector per person, each pick scaled to the same total variance, and `firstComponent` places rows along the direction they spread out most.
- `src/rng.ts` — the seeded RNG (mulberry32) and the shuffles built on it: the repo's one seeded RNG, which matchmaking, the simulator and `@workspace/ui`'s force layout use too.
