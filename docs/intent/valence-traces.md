# Intent: valence traces and live groups

Talked through on 2026-12-18. The front of the valence feature (`packages/features/valence`) can show each phone's valence as a trace, ported from the visualiser in [dimensional-reduction-exploration](https://github.com/patcon/dimensional-reduction-exploration) v4.0 (`v4-0/web/src/components/ChordViz.tsx`), and the room groups phones live by how their valence moves.

## Outcome

- The emcee's Front tool picks what the front shows: the bars it shows today, or Traces. A gear before that select opens the trace options in a dialog, as matchmaking's algorithm options do.
- Traces keep v4.0's animations: the geometry morph, the camera sweep between views, chords growing in and shrinking away, trails fading with age, the particle geometry. Order is arrival order and jumps when it changes, as in the [reaction canvas](https://github.com/patcon/polislike-partykit-reaction-canvas)'s `plugins/valenceCrossSection`. v4.0's reorder glide is not ported.
- The room clusters phones every 2 s by their last 30 s of valence (kNN graph, then Leiden), and every screen that reads streams sees the same groups.
- Traces can group, order and colour nodes by a dataset column, as matchmaking reads datasets.
- The emcee can export a `Dataset` JSON with a `valence group` label column, which matchmaking imports as a table.

## Decisions

- **`@workspace/valence-traces`** (`packages/valence-traces`) is the renderer. It depends on `three` and React, never on `room` or `valence`. The front loads it with `import()`, so phones never download three.js. MNIST code, the speaker and the reorder glide stay in the exploration repo.
- **`@workspace/clustering`** (`packages/clustering`) holds `knnGraph`, `leiden`, `stableCodes` (matching new cluster codes to the last run's by overlap, so a group keeps its colour) and `adjustedRandIndex`. Pure TypeScript. It plays scanpy to `@workspace/datasets`' AnnData: datasets is the data model, clustering computes over it. Matchmaking can use it later without importing valence.
- **`Dataset` gains named graphs** between its ids (sparse `i`, `j`, `weight`), as AnnData's `obsp`, so a kNN graph travels with the data.
- **`DataInput` moves to `@workspace/datasets`** and its pane to `@workspace/ui`, so valence and matchmaking load inputs the same way. Matchmaking moves in the same change.
- **Grouping runs in the room as a derived stream channel.** A feature declares `derive`: channels the room computes from the history of its streams, at most every `everyMs`, when a stream batch goes out. The result goes out on `room.stream` like any channel, so the emcee and the front read it with `useStream`. It is never saved and never goes through `reduce`. This adds no tick and no lifecycle event: a room where nothing moves doesn't recompute. History lives in memory, so a room that sleeps rebuilds it within one window.
- **The front's render history stays on the client**, replayed 100 ms behind as the bars are, for smooth trails. It is separate from the room's analysis history.
- **Front display is a union** in the feature's state, `{ kind: "bars" } | { kind: "traces", ... }`, set by an emcee `show` action. Trace options exist only under `traces`.

## Plan

Wave 1 runs in parallel, each in its own worktree, then merges to main. Wave 2 waits for all of wave 1.

- [x] **1a. `@workspace/clustering`, and valence grouping proved on sims.** Port `knn.ts` and `leiden.ts`; add `stableCodes` and `adjustedRandIndex`. A fixture test against scanpy, from a script that regenerates the fixture. In valence, `src/groups/` resamples each phone's history and clusters it; `tests/groups.test.ts` asserts the adjusted Rand index against the sims' known groups. **Gate:** if grouping can't recover the sim groups, wave 2 ships traces without Leiden grouping.
- [x] **1b. Datasets.** Graphs on `Dataset`, its schema and `rowsFor`. `DataInput` and its schema to `@workspace/datasets`, its pane to `@workspace/ui`; matchmaking migrated, the old copies deleted.
- [x] **1c. Room derived channels.** `Feature.derive`, stream history kept per declared channel and trimmed to its window, results sent in the stream batch, removed on `left`. Tested with a small feature in `packages/room/tests`.
- [x] **1d. `@workspace/valence-traces`.** The v4.0 port without reorder glide, speaker or MNIST, reading a ring of recent valence. A test pins the morph's layout to the source's values.
- [x] **2. Valence wiring.** The grouping channel, the `show` action and Front tool with its gear dialog, data inputs, the export, the front switching renderers. Checked in `apps/valence-demo` with 20 sims in 3 groups.

## What shipped

- **Grouping recovers the sims' groups only partly, and that's the sims.** With 20 sims, a 30 s window and the defaults, the mean adjusted Rand index is about 0.43, 0.39 and 0.33 for 2, 3 and 4 groups (40 seeds × 9 windows), against 0.59, 0.48 and 0.44 for a ceiling that knows the true groups' mean traces: the sims' groups mostly move together by design. The gate held: grouping clearly beats chance and a trivial split by mean valence (0.37, 0.24 and 0.26 on the test's runs), so traces ship with Leiden grouping. The test's floors sit about 0.05 under what grouping scores on its runs and above that split.
- **Leiden starts from the last run's groups.** Every 2 s, over 40 seeds, that cuts the share of phones changing group between runs from 0.047 to about 0.04 (runs with any change from about 0.29 to 0.26), with ARI unchanged; the rest of the churn is the window sliding.
- **One run gives groups and neighbours.** The derived channel is `cluster`, `{ group, neighbours }` per phone, so the emcee's export carries the kNN graph that grouped them. The front draws no edges: v4.0 drew none, and they weren't asked for, so they wait until they are.
- **Colouring is shared.** `dataColours` and `DataLegend` moved from matchmaking to `@workspace/ui`, and `ColumnRefSchema` to `@workspace/datasets`, so a group, a label and a number colour alike in both features.
- **Traces colour cursors and chords by the phone's colour** (its group's, a column's, or its valence's; idle yellow while idle) and keep trails and fills by valence, so the history still reads as valence. With reduced motion the camera cuts between views and chords between geometries; trails still move.
