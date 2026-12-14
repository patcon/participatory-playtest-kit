# seat-map-demo

The [`seat-map`](../seat-map/README.md) app inside the `/:uuid/demo` shell from [`demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain screens.

```sh
vp run seat-map-demo#dev     # local dev: vp dev, plus a watch build of each workspace package it uses
vp run seat-map-demo#test    # build, then the workerd test in tests/
vp run seat-map-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app holds only what the demo adds. The screens, the feature and the sims come from `seat-map`; fix them there.

- `src/main.tsx` — the demo manifest: which screen plays each role, which is a stand-in (`demo: true`), and the tool panes. It gives the demo's two participants fixed pids, `person` and `emcee`, so a count follows a swap between devices.
- `src/index.css` — the styles. Tailwind scans only this app's folder, so it adds `@source` for the screens in `apps/seat-map`; without it, classes only they use are missing.
- `src/tools.tsx` — the demo's tool panes: the Simulator, which runs up to 50 of `seat-map`'s sims from one tab (past that, every tap fans out to every sim in the tab and the page lags), and a placeholder.
- `worker/index.ts` — `Counter`, the counter's room, and `DemoRoom`, the session room, routed with `routeRoom` and `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves the counter's room. The counter's own behaviour is tested in `apps/seat-map`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
