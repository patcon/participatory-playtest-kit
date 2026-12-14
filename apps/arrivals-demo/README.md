# arrivals-demo

The [`arrivals`](../arrivals/README.md) app inside the `/:uuid/demo` shell from [`@workspace/demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain screens.

```sh
vp run arrivals-demo#dev     # local dev: vp dev, plus a watch build of each workspace package it uses
vp run arrivals-demo#test    # build, then the workerd test in tests/
vp run arrivals-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app holds only what the demo adds. The screens, the feature and the sims come from `arrivals`; fix them there.

- `src/main.tsx` — the demo manifest: which screen plays each role, which is a stand-in (`demo: true`), and the tool panes. It gives the demo's two participants fixed pids, `person` and `emcee`, so a count follows a swap between devices.
- `src/index.css` — the styles: `arrivals/styles.css` for the screens' animations, and `@source` for the screens in `apps/arrivals`, since Tailwind scans only this app's folder and would drop classes only they use.
- `src/tools.tsx` — the demo's tool panes, Simulator first: the Simulator, which runs up to 50 of `arrivals`'s sims from one tab, 20 by default (past 50, every view fans out to every sim in the tab and the page lags), arriving over a number of seconds in a bell, rush or spread. It reads the room's count source at Start: under Connected each sim's socket opens as it arrives, under Ready each taps Ready then. Then Reset demo, which stops this tab's sims and then resets the room as the emcee does.
- `vite.config.ts` — serves `apps/arrivals/public` (the favicon and the jungle's sounds) as this app's public folder, and builds the jungle's sounds before every production build, as `arrivals` does.
- `worker/index.ts` — `Arrivals`, the arrivals room, and `DemoRoom`, the session room, routed with `routeRoom` and `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves the arrivals room. The feature's own behaviour is tested in `apps/arrivals`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
