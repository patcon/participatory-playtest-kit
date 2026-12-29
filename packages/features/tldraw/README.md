# tldraw

One shared [tldraw](https://tldraw.dev) canvas per session: its room, its screens, its sims and its Simulator pane. Participants and the emcee draw, the front shows the whole drawing, and the emcee can clear it. It deploys nothing itself. Two apps show it: [`apps/tldraw-app`](../../../apps/tldraw-app/README.md) serves the plain screens, and [`apps/kitchen-sink-demo`](../../../apps/kitchen-sink-demo/README.md) shows them inside the demo shell.

```sh
vp run @workspace/tldraw#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/tldraw#typecheck
```

| Import                         | File              | What                                                                                     |
| ------------------------------ | ----------------- | ---------------------------------------------------------------------------------------- |
| `@workspace/tldraw/feature`    | `src/feature.ts`  | `tldraw`, the name its room is routed by, its socket's query, and which roles draw.      |
| `@workspace/tldraw/server`     | `src/server.ts`   | `TldrawRoom`, the Durable Object. Worker only. Route it with `routeRoom` from `room`.    |
| `@workspace/tldraw/screens`    | `src/screens.tsx` | `Front`, `Participate` and `Emcee`.                                                      |
| `@workspace/tldraw/tools`      | `src/tools.tsx`   | `Simulator`, a tool pane that runs up to 20 scribbling sims from one tab.                |
| `@workspace/tldraw/headless`   | `src/headless.ts` | `joinCanvas`, a canvas with no screen, for sims and tests.                               |
| `@workspace/tldraw/styles.css` | `src/styles.css`  | Import it in an app's CSS: tldraw's own styles, and it points Tailwind at these screens. |

## Licence

tldraw isn't open source. It runs without a key in development (`vp dev`, or any page on localhost or plain http). On a public https site it needs a [licence key](https://tldraw.dev/community/license), and without one tldraw takes the canvas away after 5 seconds. A message then says why, and that a key has been requested (`NoLicence` in `src/Canvas.tsx`). Put the key in `VITE_TLDRAW_LICENSE_KEY` when building, and tldraw finds it itself. Keys are tied to a domain and are safe to publish. The kitchen sink deploys publicly on every push to `main`, with the key from the repository variable `VITE_TLDRAW_LICENSE_KEY`.

With a hobby or trial key, and with none, tldraw reports each public page's full URL to its makers, session id included.

## Why it isn't a `room` feature

A [`room`](../../room/README.md) feature sends each screen a whole view on every change, and `reduce` settles one action at a time. A drawing that many people edit at once needs merging, small changes and undo, which tldraw's sync server already does. So `TldrawRoom` is that server alone, and the only owner of the drawing. It shares `room`'s roles, participant ids and `/agents/<name>/<session>` routes, and nothing else.

## How it works

- **Sessions are told apart by `storeId`.** tldraw's template uses `sessionId`, which is one per browser tab. The demo shows the front and a phone in one tab, and with one id between them the second screen takes over the first's session.
- **Each `pid` is its own tldraw user** (`src/identity.ts`). tldraw's default user is one per browser, and it hides the cursors of anyone who is the same user.
- **The front is read-only on the server**, not only in its screen. It and the emcee's observing preview have no cursor.
- **The emcee can limit people drawing to between 50% and 400% zoom** with their Canvas tool's switch, off by default (`src/zoom.ts`). The setting is kept in the drawing, so it's the same for everyone. A stroke is at most as long as the screen it's drawn on, so the least zoom limits its size. The front never has that limit: it zooms out to show the whole drawing, down to tldraw's own 5%. Zooming or moving the front stops it following the drawing until someone presses its "Show whole drawing" button (`src/view.ts`). The canvas has no edge, so people who pan far away and draw there make the front zoom out.
- **Participants get minimal tools** unless the emcee turns that off: a pencil, an eraser, colour, size, undo and redo (`src/minimal.tsx`). The switch is in the emcee's Canvas tool. Like the zoom limit, it's kept in the drawing (`src/settings.ts`), so it reaches every participant at once. The emcee keeps the full set.
- **A cursor only shows for the canvas the pointer is on** (`src/pointer.ts`). tldraw follows the pointer over the whole page, and the demo has up to three canvases on one.
- **In a zoomed box, the canvas undoes the zoom** (`src/styles.css`), as tldraw would put marks away from the pointer. The box gives its zoom in `--screen-zoom`, as the demo shell's phone frame does.
- **Left out:** more than one page, and image and video uploads, which would need somewhere to keep files.
- **Names and colours** changed in tldraw's people menu last until the page reloads.
- **Sims pause in a hidden tab**, as tldraw's client sends on animation frames.
- tldraw loads its fonts and icons from its own CDN.

`src/server.ts` is adapted from tldraw's MIT-licensed [sync-cloudflare template](https://github.com/tldraw/tldraw/tree/main/templates/sync-cloudflare). Keep every `tldraw` package on one version, as the client and the server share a protocol.
