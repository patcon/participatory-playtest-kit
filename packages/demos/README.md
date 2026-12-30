# @workspace/demos

Each feature's demo manifest for the [demo shell](../demo-shell/README.md): which screen plays each role, which is a stand-in, the tool panes, and any overlay. This package is the glue between the features and the shell, so a feature never depends on the shell. One entry per feature, so an app can show one demo without loading the others.

| Import                                 | File                          | What                                                                                                                            |
| -------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/demos/counter`             | `src/counter.tsx`             | `demo`: the counter, with its Simulator pane and a placeholder pane.                                                            |
| `@workspace/demos/arrivals`            | `src/arrivals.tsx`            | `demo`: arrivals, with its Simulator and Reset demo panes.                                                                      |
| `@workspace/demos/seat-map`            | `src/seat-map.tsx`            | `demo`: Seat Mapping, with its Simulator and Reset demo panes, and an overlay: the neighbour toasts and the `Toaster` they use. |
| `@workspace/demos/matchmaking`         | `src/matchmaking.tsx`         | `demo`: matchmaking, with its Simulator, Participants and Reset demo panes.                                                     |
| `@workspace/demos/valence`             | `src/valence.tsx`             | `demo`: valence, with its Simulator and Data panes.                                                                             |
| `@workspace/demos/valence-statements`  | `src/valence-statements.tsx`  | `demo`: valence statements, with its Simulator and Data panes.                                                                  |
| `@workspace/demos/valence-canvas`      | `src/valence-canvas.tsx`      | `demo`: valence canvas, with its Simulator and Data panes.                                                                      |
| `@workspace/demos/valence-watch-party` | `src/valence-watch-party.tsx` | `demo`: valence watch party, with its Simulator pane.                                                                           |
| `@workspace/demos/image-canvas`        | `src/image-canvas.tsx`        | `demo`: image canvas, with its Simulator pane.                                                                                  |
| `@workspace/demos/tldraw`              | `src/tldraw.tsx`              | `demo`: the shared tldraw canvas, with its Simulator pane.                                                                      |
| `@workspace/demos/styles.css`          | `src/styles.css`              | Import it in an app's CSS: it points Tailwind at these files, which sit outside the app.                                        |

- `src/neighbourToasts.tsx` — seat-map's overlay: a toast for each sim seated in front of, behind, left and right of the person, with its code, so the user can enter it on the phone. Each direction has a fixed id, so a toast updates in place. They stack with in front on top, then right, left and behind, each waiting for those beneath it, and they all go when the sims stop. It reads the sims through `@workspace/seat-map/sims`.
- [`apps/kitchen-sink-demo`](../../apps/kitchen-sink-demo/README.md) shows all of them, each under `/<feature>`.

```sh
vp run @workspace/demos#typecheck
```
