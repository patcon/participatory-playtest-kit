# valence-canvas

One canvas everyone's finger is on, live on the front and on every phone. Its corners are the ends and the middle of [valence](../valence/README.md)'s axis, so where a finger is is a valence too, and valence's displays, groups and sound all follow it. A [`room`](../../room/README.md) feature built on valence: the same streams, groups, settings and front, with a canvas for a remote. It deploys nothing itself. Two thin apps wrap it: [`apps/valence-canvas-app`](../../../apps/valence-canvas-app/README.md) serves the plain screens, and [`apps/valence-canvas-demo`](../../../apps/valence-canvas-demo/README.md) shows them inside the demo shell. See [the intent doc](../../../docs/intent/valence-canvas.md) for why.

```sh
vp run @workspace/valence-canvas#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence-canvas#typecheck
```

| Import                                 | File                      | What                                                                                                                                        |
| -------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/valence-canvas/feature`    | `src/feature.ts`          | The feature: valence's state and the canvas's settings, and each role's view.                                                               |
| `@workspace/valence-canvas/screens`    | `src/screens.tsx`         | `Front`, `Participate` and `Emcee`: valence's front and emcee screens (`@workspace/valence/parts`) in this feature's room, with the canvas. |
| `@workspace/valence-canvas/simulation` | `src/simulation/index.ts` | Sims that touch the canvas, and `useTouchSims(uuid)`.                                                                                       |
| `@workspace/valence-canvas/tools`      | `src/tools.tsx`           | `Simulator`, up to 50 sims from one tab; `Data`, valence's data inputs.                                                                     |
| `@workspace/valence-canvas/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens and valence's.                                                               |

- `src/feature.ts` — `CanvasSettings` is `{ onFront, cursorsOnPhones, avatars, image }`, which the emcee replaces whole with a `canvas` action. A `show` action, valence's own, also takes the canvas off the front. `participantStreams` shares the `touch` channel with phones while `cursorsOnPhones` is on, so turning it off stops the room sending cursors, not only the phones drawing them.
- `src/geometry.ts` — a place is `{ x, y }`, shares from 0 to 1 of the canvas from its top left, so it means the same on every screen. Positive is the top right corner, negative the bottom left and neutral the bottom right, each 5% in from the edges. `valenceAt` reads a place's valence, and `pointFor` goes the other way, for sims.
- `src/report.ts` — `createReporter`, what a phone sends for each touch: of its place, its valence at the emcee's resolution and its activity, those that changed, in one message. The phone works out the valence, as valence's groups read what phones send. Lifting the finger sends null for the place and the valence.
- `src/phone/pacer.ts` — a phone sends at once, then at most every 50 ms, and the last place, or the lift, always goes out.
- `src/canvas/` — `ValenceCanvas`, on the front and on phones. Cursors are read from the stream and drawn every frame, outside React: a moving finger re-renders the canvas only when it's in another corner. `springs.ts` glides each cursor to its finger in fixed steps of 1/60 s, the same at any frame rate. `painter.ts` draws only when something changed. A phone draws its own cursor where its finger is now, larger than the rest, not where the room last heard it was.
- `src/canvas/avatarImage.ts` — avatars, drawn on the device by [DiceBear](https://www.dicebear.com)'s library and never fetched from its web API. It downloads the first time a screen shows avatars. The four styles on offer are all CC0.
- The background image is an https address, which each screen loads for itself, sending no referrer. The canvas takes the image's shape, so a place is on the same part of it on every screen. Over an image, cursors are grey and a phone's canvas isn't tinted.
- `src/emcee/CanvasTool.tsx` — the emcee's Canvas tool: whether the canvas is on the front, whether phones show everyone's cursors, dots or avatars, and the image, which is loaded there first, so an address that doesn't load isn't sent. The corners' words are valence's axis labels, in its Phones tool.
- `src/streams.ts` — `valenceStreams`, valence's own channels of this feature's streams, for its parts.
- `src/simulation/` — sims are valence's people watching a shared scene, each at a place with the valence they'd have, wandering among the places that have it.
- `tests/server.test.ts` — the room's behaviour, against `tests/worker`, a Worker that serves only this feature's room. The geometry, reports, pacing and springs have unit tests beside them.
- Lint keeps this package from importing the demo shell or a `-demo` app.
