# kitchen-sink-demo

Every feature's demo on one site. `/` says what the kit is for, how a demo is laid out and where its activity fits in events and playtests, and shows a card for each demo, with a drawing and a line on what people do in it. `/<feature>` runs that feature's demo under the [`/:uuid/demo` shell](../../packages/demo-shell/README.md) mounted at that base: `/counter` opens a fresh `/counter/:uuid/demo`, `/counter/:uuid/{front,participate,emcee}` are the plain screens, and the invite QR and link keep the `/counter` prefix. Each feature starts its own sessions. The features are `counter`, `arrivals`, `seat-map`, `matchmaking`, `valence`, `valence-statements`, `valence-canvas`, `valence-watch-party`, `image-canvas` and `tldraw`, named by each feature's `name`.

```sh
vp run kitchen-sink-demo#dev     # local dev (vp dev)
vp run kitchen-sink-demo#test    # build, then the workerd test in tests/
vp run kitchen-sink-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

`vp run dev:share` (`SHARE=1`) also opens a public trycloudflare.com tunnel, for phones off the local network; press `t + enter` to close it, or `a + enter` to extend it past its one hour. The tunnel serves its own https, so the self-signed cert is dropped. Open the desktop at the `Tunnel:` URL so the invite link uses it. Anyone with the link can reach the dev server.

This app holds only its landing page, routes, Worker and config. The manifests come from [`@workspace/demos`](../../packages/demos/README.md), and everything they show from the features; fix them there.

- `src/main.tsx` — `DEMOS`, each feature's manifest, description, drawing and, if there are any on YouTube, `videos`, keyed by its name. The path's first segment picks one and renders `<DemoApp base="/<name>">`; `/` renders `DemoList`; anything else is not found.
- `src/DemoList.tsx` — the landing page: the header (a picture, and `CONTEXT`'s three parts) and a grid of cards, in the order of `DEMOS`. The footer says who is behind the kit, with their links (`PROFILES`). Each card is a plain link, so each demo loads fresh, and one with `videos` has a button for each, which plays it in a dialog (`src/VideoDialog.tsx`).
- `src/drawings.tsx` — the cards' placeholder drawings, one static SVG for each feature, in the theme's greys.
- `src/assets/room-of-phones.webp` — the picture in the landing page's header, and at the top of the repo's README.
- `src/index.css` — the styles: `@workspace/ui`'s, each feature's `styles.css`, and `@workspace/demos/styles.css`.
- `index.html` — reads the theme demo-shell last saw for `/:feature/:uuid/demo` before first paint.
- `src/assets/social-card.png` — the picture shown when any page of the site is shared, named by the `og:` tags in `index.html`. `social-card/render.sh` makes it from `social-card/card.html`, with `agent-browser`.
- `vite.config.ts` — gives the social card its full URL, as social sites need (`SITE`, the deployed address), and adds `arrivalsAssets()`, which serves arrivals' `public/` (the jungle's sounds) and builds the sounds before every production build.
- `src/assets/favicon.svg` — the app's own icon. It's bundled from `index.html` because the public folder is arrivals'.
- `worker/index.ts` — one room class per feature, `Counter`, `Arrivals`, `SeatMap`, `Matchmaking`, `Valence`, `ValenceStatements`, `ValenceCanvas`, `ValenceWatchParty` and `ImageCanvas`, each `featureRoom(<feature>)`, tldraw's own `TldrawRoom`, and `DemoRoom`, the session room. `fetch` tries each feature's `routeRoom`, image canvas's pictures (`routePictures`) before its room, then `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves each feature's room, image canvas's pictures and the demo room.
- `cloudflare.config.ts` — Worker config (`cf/config`), with the eleven Durable Objects, and `PICTURES`, the R2 bucket that keeps image canvas's pictures. In dev it's a local one, in `.cloudflare/`.

## Deploying needs R2

`cf deploy` makes the `PICTURES` bucket the first time. For that, R2 must be enabled on the Cloudflare account, and the API token that deploys (`CLOUDFLARE_API_TOKEN` in the repo's secrets) needs R2 edit as well as Workers edit. Without either, the whole deploy fails, not only image canvas.
