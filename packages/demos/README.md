# @workspace/demos

Each feature's demo manifest for the [demo shell](../demo-shell/README.md): which screen plays each role, which is a stand-in, the tool panes, and any overlay. This package is the glue between the features and the shell, so a feature never depends on the shell. One entry per feature, so an app that shows one demo doesn't load the others.

| Import                                | File                         | What                                                                                                                                               |
| ------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/demos/counter`            | `src/counter.tsx`            | `demo`: the counter, with fixed pids `person` and `emcee` so a count follows a swap, its Simulator pane and a placeholder pane.                    |
| `@workspace/demos/arrivals`           | `src/arrivals.tsx`           | `demo`: arrivals, with the same fixed pids, its Simulator and Reset demo panes.                                                                    |
| `@workspace/demos/seat-map`           | `src/seat-map.tsx`           | `demo`: Seat Mapping, the person as `PERSON`, its Simulator and Reset demo panes, and an overlay: the neighbour toasts and the `Toaster` they use. |
| `@workspace/demos/matchmaking`        | `src/matchmaking.tsx`        | `demo`: matchmaking, with fixed pids `person` and `emcee`, and its Simulator, Participants and Reset demo panes.                                   |
| `@workspace/demos/valence`            | `src/valence.tsx`            | `demo`: valence, with fixed pids `person` and `emcee` so a bar follows a swap, and its Simulator and Data panes.                                   |
| `@workspace/demos/valence-statements` | `src/valence-statements.tsx` | `demo`: valence statements, with the same fixed pids, and its Simulator and Data panes.                                                            |
| `@workspace/demos/styles.css`         | `src/styles.css`             | Import it in an app's CSS: it points Tailwind at these files, which sit outside the app.                                                           |

- `src/neighbourToasts.tsx` — seat-map's overlay: a toast for each sim seated in front of, behind, left and right of the person, with its code, so the user can enter it on the phone. Each direction has a fixed id, so a toast updates in place, and they all go when the sims stop. It reads the sims through `@workspace/seat-map/sims`.
- Apps that show these: `apps/<feature>-demo`, each showing one demo at `/`, and [`apps/kitchen-sink-demo`](../../apps/kitchen-sink-demo/README.md), showing all of them, each under `/<feature>`.

```sh
vp run @workspace/demos#typecheck
```
