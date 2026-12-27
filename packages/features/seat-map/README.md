# @workspace/seat-map

Seat Mapping: each phone shows its own 4-digit code above a number pad, people enter the codes of those seated next to them, and the front screen draws the room's map forming as a force-directed graph. A [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/), from the design docs' protocol 01 (Seat Mapping) and view 01 (Connectivity Graph), with the reaction canvas's `neighbor` plugin as prior art. This package is the feature, its screens, its sims and its tool panes. It deploys nothing itself. Two thin apps wrap it: [`apps/seat-map-app`](../../../apps/seat-map-app/README.md) serves the plain screens, and [`apps/seat-map-demo`](../../../apps/seat-map-demo/README.md) shows them inside the demo shell.

```sh
vp run @workspace/seat-map#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/seat-map#typecheck
```

| Import                           | File                      | What                                                                                                                                                      |
| -------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/seat-map/feature`    | `src/feature.ts`          | The feature: codes issued on join, undirected links from entered codes, a reset, and each role's view.                                                    |
| `@workspace/seat-map/screens`    | `src/screens.tsx`         | `Front` (the graph), `Participate` (your code and a keypad) and `Emcee` (counts and Reset), each on `useRoom`.                                            |
| `@workspace/seat-map/simulation` | `src/simulation/index.ts` | Sims seated in a grid around a person, entering their neighbours' codes: `seatMapCrowd` and `seating`.                                                    |
| `@workspace/seat-map/sims`       | `src/sims.ts`             | `useSeatMapSims`: the session's sims (`crowdsByKey`, so they outlive the pane), and one emcee connection giving everyone's code.                          |
| `@workspace/seat-map/tools`      | `src/tools.tsx`           | Tool panes: `Simulator` (rows, columns, PINs submitted by each sim, which neighbours they come from, duration) and `ResetDemo`; `PERSON`, the seated pid. |
| `@workspace/seat-map/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens, which sit outside the app.                                                                |

- `Participate` takes an optional `pid`, and `Emcee` an optional `previewPid` for its preview's participant. Without them, each uses an id kept for the tab, so a reload is the same participant and another tab someone else. A demo passes fixed ones; the sims seat `PERSON` mid-grid.
- `src/front/layout.ts` — the front's force layout, pure and tested: each node has a home scattered over the stage that holds it firmly while it has no links; each link weakens that pull and aims it at the middle of its group's homes, so link and charge forces knit linked people together. A new node starts just off a random edge (`offEdge` from `@workspace/ui/lib/edges`); once it has arrived, the edges push it back and never let it past. Link, charge and collide are sized to the stage, so a full room fits a phone.
- `src/front/ForceGraph.tsx` — runs the layout on the stage and renders it as SVG on each tick. People in the first view fade in at home; later ones fly in from an edge, unless motion is reduced. A new link flashes.
- `src/simulation/` — `seating.ts` (who sits where; row 0 is the front, and facing it, left is the column before), `entering.ts` (a sim's policy: join, then enter its picks' codes at eased times, retrying while a code isn't known yet), and the crowd. A sim gets codes from a `codeOf` its page gives it, such as an emcee view's. Lint lets this folder import only `../feature.ts`, `@workspace/room` (the protocol a phone speaks) and `@workspace/simulator`.
- `tests/server.test.ts` — the room's behaviour, against `tests/worker`, a Worker that serves only this feature's room.
