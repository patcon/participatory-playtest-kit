# kitchen-sink-demo

Every feature's demo on one site. `/` lists them. `/<feature>` runs that feature's demo exactly as its own `-demo` app runs it at `/`, under the [`/:uuid/demo` shell](../../packages/demo-shell/README.md) mounted at that base: `/counter` opens a fresh `/counter/:uuid/demo`, `/counter/:uuid/{front,participate,emcee}` are the plain screens, and the invite QR and link keep the `/counter` prefix. Each feature starts its own sessions. The features are `counter`, `arrivals` and `seat-map`, named by each feature's `name`.

```sh
vp run kitchen-sink-demo#dev     # local dev: vp dev, plus a watch build of each workspace package it uses
vp run kitchen-sink-demo#test    # build, then the workerd test in tests/
vp run kitchen-sink-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, as the other `-demo` apps do, so a phone on the same network can open the QR code's link. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app holds only its routes, Worker and config. The manifests come from [`@workspace/demos`](../../packages/demos/README.md), and everything they show from the features; fix them there.

- `src/main.tsx` — `DEMOS`, each feature's manifest keyed by its name. The path's first segment picks one and renders `<DemoApp base="/<name>">`; `/` renders the list, with plain links so each demo loads fresh; anything else is not found.
- `src/index.css` — the styles: `@workspace/ui`'s, each feature's `styles.css`, and `@workspace/demos/styles.css`.
- `index.html` — reads the theme demo-shell last saw for `/:feature/:uuid/demo` before first paint.
- `vite.config.ts` — adds `arrivalsAssets()`, which serves arrivals' `public/` (the jungle's sounds) and builds the sounds before every production build.
- `src/assets/favicon.svg` — the app's own icon. It's bundled from `index.html` because the public folder is arrivals'.
- `worker/index.ts` — one room class per feature, `Counter`, `Arrivals` and `SeatMap`, each `featureRoom(<feature>)`, and `DemoRoom`, the session room. `fetch` tries each feature's `routeRoom`, then `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves each feature's room and the demo room.
- `cloudflare.config.ts` — Worker config (`cf/config`), with the four Durable Objects.
