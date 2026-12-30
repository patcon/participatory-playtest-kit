# valence-watch-party

A YouTube video on the front that plays only while enough people keep a finger on their phones. Everyone touches [valence canvas](../valence-canvas/README.md)'s canvas, with the words the emcee picks in its corners, and the emcee sets how many must. A [`room`](../../room/README.md) feature. It deploys nothing itself. Two apps show it: [`apps/valence-watch-party-app`](../../../apps/valence-watch-party-app/README.md) serves the plain screens, and [`apps/kitchen-sink-demo`](../../../apps/kitchen-sink-demo/README.md) shows them inside the demo shell. See [the intent doc](../../../docs/intent/valence-watch-party.md) for why, and for how YouTube's player behaves.

```sh
vp run @workspace/valence-watch-party#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence-watch-party#typecheck
```

| Import                                      | File                      | What                                                                                       |
| ------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| `@workspace/valence-watch-party/feature`    | `src/feature.ts`          | The feature: the video, how many must touch, the override and jumps, and each role's view. |
| `@workspace/valence-watch-party/screens`    | `src/screens.tsx`         | `Front`, `Participate` and `Emcee`.                                                        |
| `@workspace/valence-watch-party/simulation` | `src/simulation/index.ts` | `useTouchSims(uuid)`: valence canvas's sims, in this feature's room.                       |
| `@workspace/valence-watch-party/tools`      | `src/tools.tsx`           | `Simulator`, up to 50 sims from one tab, which can be told to keep touching.               |
| `@workspace/valence-watch-party/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens and the canvas's.           |

- `src/feature.ts` — the emcee's actions are `video`, `threshold`, `override`, `jump`, `canvasOnFront`, `captions`, `speed`, `axisLabels` and `cursors`. The front and phones have none. The front's and the emcee's views are the whole state, and `here`, how many people are here. A `video` with a new id puts `override` back to null. Each front sends what its player is doing on the host stream `player`, which the emcee reads.
- `src/gate.ts` — how many must touch, and whether the video is to play. Enough plays it at once. Too few pause it after a second. An override applies at once.
- `src/player/controller.ts` — keeps a player doing what's wanted, and reports it. It knows the player only as a `PlayerPort`. `src/player/fakeYouTube.ts` is one that behaves as YouTube's was measured to, for its tests.
- `src/player/youtube.ts` — the real one: loads YouTube's script once a page, and puts a player in an element.
- `src/player/report.ts` — `PlayerReport`, what a front says its player is doing.
- `src/hooks/effects/usePlayer.ts` — a player for as long as the front is mounted. It keeps how far the video has got in session storage, so a reload carries on from there.
- `src/videoId.ts` — `parseVideoId`, the video a link is to: watch, youtu.be, shorts, embed and live links on YouTube's own hosts, or a bare id.
- `src/front/` — `Stage`, the video with the canvas beside it, or under it on a tall screen, and `Playhead` under the video, and `TouchMeter` between it and the canvas: how many are touching against how many must. The emcee's `TouchBar` says the same. Nothing goes over the video.
- `src/emcee/QuickControls.tsx` — the emcee's page: large buttons for what's reached for while the video plays.
- `src/emcee/tools.tsx` — the Tools drawer's tabs, Video, Touch and Canvas: every setting, the page's too, as plain fields.
- `Front` with `preview`, for the emcee's, shows a still of the video. It makes no player and sends no `player`.
- `tests/server.test.ts` — the room's behaviour, against `tests/worker`, a Worker that serves only this feature's room. The gate, the controller and the links have unit tests beside them.
- Lint keeps this package from importing the demo shell or the kitchen sink.
