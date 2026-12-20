# TLA-ts models

These are [TLA-ts](https://tla-ts.com) 0.0.22 models of the room and its features, from a model-checking pass on 2026-12-19. The findings and follow-up work are in [issue #4](https://github.com/patcon/participatory-playtest-kit/issues/4).

To run one: `npx tla docs/research/tla/<name>.tla.ts`.

| Model                | What it checks                                               | Imports the real code?            | Result                                                                                            |
| -------------------- | ------------------------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `room.tla.ts`        | Presence and the ping/sweep in `packages/room/src/server.ts` | No, restated                      | Fails `neverDropsAnAnsweringPhone` (finding 1). Presence alone holds.                             |
| `counter.tla.ts`     | Counter reducer with the sweep's prune                       | Yes                               | Fails `countIsSumOfTaps` (finding 2)                                                              |
| `seatmap.tla.ts`     | Seat-map reducer                                             | Yes                               | Fails `lastEntryMatchesLinks` (finding 2). The other invariants hold.                             |
| `arrivals.tla.ts`    | Arrivals reducer                                             | Yes                               | Fails `emceeCanGoBackToArriving` (finding 3)                                                      |
| `stream.tla.ts`      | Valence stream batching in `server.ts`                       | No, restated                      | Fails `frontShowsNewest` on same-millisecond ties (finding 4). Holds when the clock always ticks. |
| `link.tla.ts`        | Demo-shell pairing                                           | No, a restatement of `machine.ts` | Holds (156 states)                                                                                |
| `matchmaking.tla.ts` | Matchmaking reducer                                          | Yes                               | No violation in 13,179 states, but the search didn't finish                                       |
| `machine.tla.ts`     | The XState machine itself                                    | Yes                               | Can't be searched: 0.0.22 rejects `@view`                                                         |

The `*.trace.txt` files are TLC's output for each failing model, with the step-by-step trace.

To get the "holds" results, the failing invariant was unexported (`seatmap`, `room`) or the clock was made to tick on every send (`stream`).

These files aren't held to the repo's lint rules: `vite.config.ts` excludes this folder.
