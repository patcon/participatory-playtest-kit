# image-canvas

Everyone's finger on one picture, live on the front and on every phone. The emcee picks the picture from a grid on their phone, and adds their own to it. A [`room`](../../room/README.md) feature built on [`touch-canvas`](../../touch-canvas/README.md), with its pictures in an R2 bucket. It has nothing to do with valence: for a canvas where a place is also an answer, see [`valence-canvas`](../valence-canvas/README.md). It deploys nothing itself. Two thin apps wrap it: [`apps/image-canvas-app`](../../../apps/image-canvas-app/README.md) serves the plain screens, and [`apps/image-canvas-demo`](../../../apps/image-canvas-demo/README.md) shows them inside the demo shell. See [the intent doc](../../../docs/intent/image-canvas.md) for why.

```sh
vp run @workspace/image-canvas#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/image-canvas#typecheck
```

| Import                               | File                      | What                                                                                                 |
| ------------------------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `@workspace/image-canvas/feature`    | `src/feature.ts`          | The feature: which picture shows, those the emcee added, everyone's cursors, and each role's view.   |
| `@workspace/image-canvas/server`     | `src/server.ts`           | `routePictures(request, bucket, fetchSource?)`, which serves and adds pictures. For the Worker only. |
| `@workspace/image-canvas/screens`    | `src/screens.tsx`         | `Front`, `Participate` and `Emcee`.                                                                  |
| `@workspace/image-canvas/simulation` | `src/simulation/index.ts` | Sims that touch the picture, and `useTouchSims(uuid)`.                                               |
| `@workspace/image-canvas/tools`      | `src/tools.tsx`           | `Simulator`, up to 50 sims from one tab.                                                             |
| `@workspace/image-canvas/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens.                                      |

A Worker that serves it binds a bucket, and tries `routePictures` before `routeRoom`, as the pictures' paths are under the room's:

```ts
// cloudflare.config.ts
env: { PICTURES: bindings.r2() },

// worker/index.ts
routePictures(request, env.PICTURES) ?? routeRoom(request, imageCanvas, ctx.exports.ImageCanvas);
```

- `src/pictures.ts` — `DEFAULT_PICTURES`, four pictures every session has, each a slug, a name and a link. The repo holds no picture files. A picture's id is a default's slug, or the SHA-256 of an added one's bytes.
- `src/feature.ts` — the state is `{ picture, added, cursors }`, and says what's in the grid; the bucket only holds bytes. The emcee's actions are `pick`, which does nothing for a picture that isn't in the grid, `add`, which puts one in without showing it, and `cursors`. Phones and the front have none.
- `src/server.ts` — the pictures, under `/agents/image-canvas/<session>/pictures`:
  - `GET <id>` serves one. A default is fetched from its link the first time, and kept in the bucket at `defaults/<link>`, so a changed link is a new picture. An added one is at `sessions/<session>/<hash>`, so any other session gets a 404 for it. A default whose site fails is a 502, and is tried again at the next request.
  - `POST` adds one: an image as the body, or `{ "url": "https://…" }` as JSON. It answers `{ picture }`, or `{ error }` in words for the emcee.
  - Every picture passes one check, whatever its origin: a PNG, JPEG, WebP or GIF by its first bytes, never by its claimed type, and at most 10 MB, counted as it's read. SVG is refused. Pictures go out with the type found, `nosniff`, and a CSP that allows nothing.
- `src/PictureCanvas.tsx` — the picture under everyone's cursors. The canvas takes its shape once it's loaded, so a place is on the same part of it on every screen. One that can't be loaded says so.
- `src/emcee/` — the emcee's page: `AddPicture`, which takes a pasted image at once, a link once Add is pressed, or a chosen file, and `PictureGrid`.
- `src/report.ts` — `createReporter`, what a phone sends for each touch: its place, when that's changed.
- `src/simulation/` — sims' fingers wander between a few spots the whole crowd is drawn to, lifted now and then.
- `tests/server.test.ts` — the room's and the pictures' behaviour, against `tests/worker`, whose network is a stand-in that gives a different picture every time.
- Lint keeps this package from importing the demo shell or a `-demo` app.
