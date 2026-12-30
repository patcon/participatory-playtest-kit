# valence-canvas

One canvas everyone's finger is on, live on the front and on every phone. Its corners are the ends and the middle of [valence](../valence/README.md)'s axis, so where a finger is is a valence too, and valence's displays, groups and sound all follow it. A [`room`](../../room/README.md) feature built on valence: the same streams, groups, settings and front, with a canvas for a remote. It deploys nothing itself. Two apps show it: [`apps/valence-canvas-app`](../../../apps/valence-canvas-app/README.md) serves the plain screens, and [`apps/kitchen-sink-demo`](../../../apps/kitchen-sink-demo/README.md) shows them inside the demo shell. See [the intent doc](../../../docs/intent/valence-canvas.md) for why.

```sh
vp run @workspace/valence-canvas#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence-canvas#typecheck
```

| Import                                 | File                      | What                                                                                                                                                                                                |
| -------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/valence-canvas/feature`    | `src/feature.ts`          | The feature: valence's state and the canvas's settings, and each role's view.                                                                                                                       |
| `@workspace/valence-canvas/parts`      | `src/parts.ts`            | `CornerCanvas`, `useCornerTouch` and `ValenceCursorFields`, for a feature whose phones touch the same canvas in a room of its own, as [valence watch party](../valence-watch-party/README.md)'s do. |
| `@workspace/valence-canvas/screens`    | `src/screens.tsx`         | `Front`, `Participate` and `Emcee`: valence's front and emcee screens (`@workspace/valence/parts`) in this feature's room, with the canvas.                                                         |
| `@workspace/valence-canvas/simulation` | `src/simulation/index.ts` | Sims that touch the canvas, and `useTouchSims(uuid)`; `touchCrowd` and `touchSims` take another feature whose room they join.                                                                       |
| `@workspace/valence-canvas/tools`      | `src/tools.tsx`           | `Simulator`, up to 50 sims from one tab; `Data`, valence's data inputs.                                                                                                                             |
| `@workspace/valence-canvas/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens and valence's.                                                                                                                       |

- The canvas, its cursors and avatars, and the phone's screen are [`@workspace/touch-canvas`](../../touch-canvas/README.md)'s. This package gives it corners, a valence for each place, and valence's front and emcee screens.
- `src/feature.ts` — `CanvasSettings` is the shared `CursorSettings`, `colorByValence` and `onFront`, which the emcee replaces whole with a `canvas` action. Its schema is strict, so a setting it doesn't have, such as an image, is refused. A `show` action, valence's own, also takes the canvas off the front. `participantStreams` shares the `touch` and `valence` channels with phones while `cursorsOnPhones` is on.
- `src/geometry.ts` — positive is the top right corner, negative the bottom left and neutral the bottom right, each 5% in from the edges. `valenceAt` reads a place's valence, and `pointFor` goes the other way, for sims. `createValenceReader` reads what a phone sends: at {−1, 0, +1} or {−1, +1} the word its finger is nearest, held until another is clearly nearer, and at finer resolutions `valenceAt` snapped as valence's remote snaps it.
- `src/report.ts` — `createReporter`, what a phone sends for each touch: of its place, its valence at the emcee's resolution and its activity, those that changed, in one message. The phone works out the valence, as valence's groups read what phones send. Lifting the finger sends null for the place and the valence.
- `src/CornerCanvas.tsx` — the canvas with the axis's words in its corners, each cursor in the colour of the valence its phone sends, not of its place: at a coarse resolution, such as {−1, 0, +1}, it's one of a few colours on every screen, as is the tint over a phone's own canvas. With `colorByValence` off cursors are grey, and the tint stays. The word a phone's own finger counts as stands out, or at finer resolutions the nearest.
- `src/useCornerTouch.ts` — a phone's finger on that canvas: what it sends for each touch, and the word that stands out for it.
- `src/cursorColors.ts` — cursors' colours, gliding from one level to the next with valence's own `followStep`.
- `src/emcee/CanvasTool.tsx` — the emcee's Canvas tool: whether the canvas is on the front, whether phones show everyone's cursors, their avatars, and whether valence colours them (`ValenceCursorFields`). The corners' words are valence's axis labels, in its Phones tool.
- `src/streams.ts` — `valenceStreams`, valence's own channels of this feature's streams, for its parts.
- `src/simulation/` — sims are valence's people watching a shared scene, each at a place with the valence they'd have, wandering among the places that have it.
- `tests/server.test.ts` — the room's behaviour, against `tests/worker`, a Worker that serves only this feature's room. The geometry and reports have unit tests beside them.
- Lint keeps this package from importing the demo shell or the kitchen sink.
